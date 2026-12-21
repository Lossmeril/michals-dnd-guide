"use server";

import { requireAdmin } from "@/lib/auth";
import { fileFrom } from "@/lib/result";
import type { Enums, TablesInsert } from "@/lib/types/database.types";
import { type ImageTarget, uploadImage } from "@/lib/uploadImage";
import { localize } from "@/lib/i18n/localize";
import { parseStatBlock, statBlockSource } from "@/lib/rules/statBlocks";
import { check, db, run, saveBySlug, type SlugTable } from "./_run";

// ----- Images -----

export async function uploadRulebookImage(
  target: Extract<
    ImageTarget,
    "classes" | "races" | "perks" | "traits" | "items" | "rulebook" | "bestiary"
  >,
  formData: FormData,
) {
  return run(async () => {
    const { publicUrl } = await uploadImage(
      await db(),
      target,
      fileFrom(formData),
      "admin",
    );
    return publicUrl;
  });
}

// ----- Races, backgrounds, items, languages -----
// A new row is inserted; an existing one is updated by its id, which never changes

export async function saveRace(isNew: boolean, row: TablesInsert<"races">) {
  return run(() => saveBySlug("races", isNew, row));
}

export async function saveBackground(
  isNew: boolean,
  row: TablesInsert<"backgrounds">,
) {
  return run(() => saveBySlug("backgrounds", isNew, row));
}

export async function saveItem(isNew: boolean, row: TablesInsert<"items">) {
  return run(() => saveBySlug("items", isNew, row));
}

export async function saveLanguage(
  isNew: boolean,
  row: TablesInsert<"languages">,
  relatedIds: string[],
) {
  return run(async () => {
    await saveBySlug("languages", isNew, row);
    // Links go both ways; each pair is stored once
    const supabase = await db();
    check(
      await supabase
        .from("language_relations")
        .delete()
        .or(`language_id.eq.${row.id},related_id.eq.${row.id}`),
    );
    const pairs = [...new Set(relatedIds)]
      .filter((id) => id !== row.id)
      .map((related_id) => ({ language_id: row.id, related_id }));
    if (pairs.length) {
      check(await supabase.from("language_relations").insert(pairs));
    }
    return row.id;
  });
}

// ----- Bestiary -----

export async function saveBestiaryCategory(
  isNew: boolean,
  row: TablesInsert<"bestiary_categories">,
) {
  return run(() => saveBySlug("bestiary_categories", isNew, row));
}

export async function saveCreature(isNew: boolean, row: TablesInsert<"creatures">) {
  return run(async () => {
    // The link to its wiki entry is kept here, never by the form
    const fields = { ...row };
    delete fields.wiki_entry_id;
    await saveBySlug("creatures", isNew, fields);
    await writeCreatureToWiki(fields.id);
    return fields.id;
  });
}

/**
 * Writes a creature into its entry in the adventure that holds the bestiary
 * (Svět): the Czech name, text, picture and stat block, the entry made on the
 * first save. The wiki is Czech, so only that side goes; an empty Czech side
 * falls back to the English. Nothing happens when no adventure holds it.
 */
const writeCreatureToWiki = async (id: string) => {
  const supabase = await db();
  const { data: adventure } = check(
    await supabase.from("adventures").select("id").eq("holds_bestiary", true).maybeSingle(),
  );
  if (!adventure) return;
  const c = check(
    await supabase.from("creatures").select("*, category:bestiary_categories(name)").eq("id", id).single(),
  ).data!;
  const cs = (text: string | null) => localize(text, "cs")?.trim() ?? "";

  const entry = {
    adventure_id: adventure.id,
    category: "bestiary" as const,
    title: cs(c.name),
    body: cs(c.description),
    image_url: c.image_url,
  };
  let entryId = c.wiki_entry_id;
  if (entryId) {
    check(await supabase.from("wiki_entries").update(entry).eq("id", entryId));
  } else {
    entryId = check(await supabase.from("wiki_entries").insert(entry).select("id").single()).data!.id;
    check(await supabase.from("creatures").update({ wiki_entry_id: entryId }).eq("id", id));
  }

  if (c.stat_block?.trim()) {
    // As the rulebook shows it: the category stands in for a missing subtitle
    const subtitle = /^subtitle\s*:/im.test(c.stat_block) ? "" : `subtitle: ${c.category?.name ?? ""}\n`;
    const block = parseStatBlock("npc", `name: ${c.name}\n${subtitle}${c.stat_block}`, "cs");
    check(await supabase.from("wiki_stat_blocks").upsert({ entry_id: entryId, body: statBlockSource(block) }));
  } else {
    check(await supabase.from("wiki_stat_blocks").delete().eq("entry_id", entryId));
  }
};

// ----- Classes and skills -----

export async function saveClass(
  isNew: boolean,
  row: TablesInsert<"classes">,
  parentIds: string[],
) {
  return run(async () => {
    await saveBySlug("classes", isNew, row);
    const supabase = await db();
    check(await supabase.from("class_parents").delete().eq("class_id", row.id));
    if (parentIds.length) {
      check(
        await supabase
          .from("class_parents")
          .insert(parentIds.map((parent_id) => ({ class_id: row.id, parent_id }))),
      );
    }
    return row.id;
  });
}

export async function saveSkill(row: TablesInsert<"skills">) {
  return run(async () => {
    const t = (await db()).from("skills");
    const { data } = check(
      row.id
        ? await t.update(row).eq("id", row.id).select("id").single()
        : await t.insert(row).select("id").single(),
    );
    return data!.id;
  });
}

export async function deleteSkill(id: number) {
  return run(async () => {
    check(await (await db()).from("skills").delete().eq("id", id));
    return null;
  });
}

// ----- Perks -----

export type RequirementInput = {
  kind: Enums<"requirement_kind">;
  level: number | null;
  class_ids: string[];
  required_perk_id: string | null;
};

export type ClassLinkInput = { class_id: string; is_core: boolean; sort: number };

/** Saves the perk with its class links and requirements, replacing the old ones */
export async function savePerk(
  isNew: boolean,
  row: TablesInsert<"perks">,
  links: ClassLinkInput[],
  requirements: RequirementInput[],
) {
  return run(async () => {
    await saveBySlug("perks", isNew, row);
    const supabase = await db();

    check(await supabase.from("class_perks").delete().eq("perk_id", row.id));
    if (links.length) {
      check(
        await supabase
          .from("class_perks")
          .insert(links.map((l) => ({ ...l, perk_id: row.id }))),
      );
    }

    // Requirement classes go with their requirement (on delete cascade)
    check(await supabase.from("perk_requirements").delete().eq("perk_id", row.id));
    for (const { class_ids, ...req } of requirements) {
      const { data } = check(
        await supabase
          .from("perk_requirements")
          .insert({ ...req, perk_id: row.id })
          .select("id")
          .single(),
      );
      if (class_ids.length) {
        check(
          await supabase
            .from("perk_requirement_classes")
            .insert(
              class_ids.map((class_id) => ({ class_id, requirement_id: data!.id })),
            ),
        );
      }
    }
    return row.id;
  });
}

// ----- Traits -----

export async function saveTrait(
  id: number | null,
  row: Pick<
    TablesInsert<"traits">,
    "name" | "flavour" | "description" | "upside" | "downside" | "image_url"
  >,
) {
  return run(async () => {
    const t = (await db()).from("traits");
    const { data } = check(
      id
        ? await t.update(row).eq("id", id).select("id").single()
        : await t.insert({ ...row, is_custom: false }).select("id").single(),
    );
    return data!.id;
  });
}

/** Approving puts a player's custom trait in everyone's list */
export async function setTraitApproved(id: number, approved: boolean) {
  return run(async () => {
    const user = await requireAdmin();
    check(
      await (await db())
        .from("traits")
        .update({ approved_by: approved ? user.id : null })
        .eq("id", id),
    );
    return null;
  });
}

// ----- Deleting -----

const DELETABLE: SlugTable[] = [
  "races",
  "classes",
  "perks",
  "backgrounds",
  "languages",
  "items",
  "bestiary_categories",
  "creatures",
];

export async function deleteRow(table: SlugTable, id: string) {
  return run(async () => {
    if (!DELETABLE.includes(table)) throw new Error("Unknown table");
    check(await (await db()).from(table).delete().eq("id", id));
    return null;
  });
}

export async function deleteTrait(id: number) {
  return run(async () => {
    check(await (await db()).from("traits").delete().eq("id", id));
    return null;
  });
}

/** Makes someone a player, a DM or an admin; the database refuses non-admins */
export async function setUserRole(
  userId: string,
  role: Enums<"user_role">,
) {
  return run(async () => {
    check(await (await db()).rpc("set_user_role", { p_user: userId, p_role: role }));
    return null;
  });
}

/** Sets the password new accounts need; an empty one opens sign-ups to anyone */
export async function setSignupPassword(password: string) {
  return run(async () => {
    check(await (await db()).rpc("set_signup_password", { p_password: password }));
    return password.trim() ? new Date().toISOString() : null;
  });
}

/** Inserts a credit (no id) or updates one; returns its id */
export async function saveCredit(row: TablesInsert<"credits">) {
  return run(async () => {
    const t = (await db()).from("credits");
    const { id, ...fields } = row;
    const { data, error } = id
      ? await t.update(fields).eq("id", id).select("id").single()
      : await t.insert(fields).select("id").single();
    if (error) throw error;
    return data.id;
  });
}

export async function deleteCredit(id: number) {
  return run(async () => {
    check(await (await db()).from("credits").delete().eq("id", id));
    return null;
  });
}
