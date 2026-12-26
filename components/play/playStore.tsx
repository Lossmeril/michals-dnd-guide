"use client";

// What changes in play, shared by the character panel and the journal so
// either can manage it: pools and Scars, the purse, Material, the items, and
// the player's options. Every change shows at once and is saved behind it;
// if a save fails, the change is rolled back and a toast says why.
//
// Changes made elsewhere (the DM, another tab) arrive live and replace what's
// shown, except while one of this screen's own saves of the same kind is on
// its way: then the later save wins, as anywhere else.
//
// Pools and Scars belong to the character in this campaign; the purse and
// the items to the character everywhere; the options to the player's seat;
// the journal's notes to the character in this campaign, written only by its
// owner (their edits are saved after a pause in typing).

import { readMarks, type PageMarks } from "@/lib/rules/journalMarks";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  createNote,
  createNoteCategory,
  deleteNoteCategory,
  fetchNoteCategories,
  renameNoteCategory,
  fetchMarks,
  saveMarks,
  addInventoryRows,
  deleteInventoryRow,
  deleteNote,
  fetchNotes,
  fetchPlayState,
  savePlayState,
  setPlayerSettings,
  setCharacterStory,
  setPurse,
  updateInventoryRow,
  updateNote,
  type Seat,
} from "@/lib/endpoints/play";
import { fetchKnowledge } from "@/lib/endpoints/wiki";
import { fetchAssets } from "@/lib/endpoints/character_assets";
import type { CharacterAsset } from "@/lib/rules/assets";
import { useDict } from "@/lib/i18n/client";
import type { KnownEntry } from "@/lib/rules/wiki";
import { backgroundVariant, type Build, type Rulebook } from "@/lib/rules/character";
import { emptyPlayState, playStateChanges, playStateFromRow, type PlayState } from "@/lib/rules/play";
import { readSettings, type PlayerSettings } from "@/lib/rules/playerSettings";
import type { Tables } from "@/lib/types/database.types";
import { joinLive } from "@/lib/liveChannel";

type Row = Tables<"character_items">;
export type Note = Tables<"journal_notes">;
/** Ink and stickers, by page key */
export type Marks = Record<string, PageMarks>;
type NotePatch = { title?: string; body?: string; category_id?: number | null };
export type NoteCategory = Tables<"journal_note_categories">;

/** How long typing has to pause before a note is saved */
const NOTE_SAVE_DELAY = 800;

const usePlaySession = ({
  seat,
  rb,
  build,
  character,
  inventory,
}: {
  seat: Seat;
  rb: Rulebook;
  build: Build;
  character: Tables<"characters">;
  inventory: Row[];
}) => {
  const t = useDict().play;
  const failed = (e: unknown) => toast.error(e instanceof Error ? `${t.saveFailed} ${e.message}` : t.saveFailed);

  // Saves still on their way, per kind; live changes of that kind wait for them
  const pending = useRef({ state: 0, purse: 0, items: 0, notes: 0, marks: 0, story: 0 });
  const track = <T,>(kind: keyof typeof pending.current, saving: Promise<T>) => {
    pending.current[kind]++;
    return saving.finally(() => pending.current[kind]--);
  };

  // --- Pools, Scars, Danger Level, dying: this campaign's row ---------------
  const [state, setState] = useState<PlayState>(emptyPlayState);
  const [loaded, setLoaded] = useState(false);
  const stateRef = useRef(state);
  useEffect(() => {
    let live = true;
    fetchPlayState(seat.campaignId, seat.characterId).then(
      (row) => {
        if (!live) return;
        const s = playStateFromRow(row);
        stateRef.current = s;
        setState(s);
        setLoaded(true);
      },
      (e) => live && failed(e),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per seat
  }, [seat.campaignId, seat.characterId]);

  const set = (next: PlayState) => {
    const before = stateRef.current;
    const changes = playStateChanges(before, next);
    stateRef.current = next;
    setState(next);
    if (Object.keys(changes).length === 0) return;
    track("state", savePlayState(seat.campaignId, seat.characterId, changes)).catch((e) => {
      stateRef.current = before;
      setState(before);
      failed(e);
    });
  };

  // --- Purse and Material: the character's, everywhere ---------------------
  const variant = backgroundVariant(rb, build);
  const [purse, setPurseState] = useState({
    coins: character.coins_copper ?? variant?.coins_copper ?? 0,
    material: character.material ?? variant?.material ?? 0,
  });
  const purseRef = useRef(purse);
  const savePurse = (next: { coins: number; material: number }) => {
    const before = purseRef.current;
    purseRef.current = next;
    setPurseState(next);
    // Both go in, so the first change also fixes the starting purse in place
    track("purse", setPurse(character.id, next.coins, next.material)).catch((e) => {
      purseRef.current = before;
      setPurseState(before);
      failed(e);
    });
  };

  // --- Personality and backstory: the character's, written in the journal --
  type Story = { personality: string; backstory: string };
  const [story, setStoryState] = useState<Story>({
    personality: character.personality ?? "",
    backstory: character.backstory ?? "",
  });
  const storyRef = useRef(story);
  const storyUnsaved = useRef<Partial<Story>>({});
  const storyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flushStory = () => {
    clearTimeout(storyTimer.current);
    const patch = storyUnsaved.current;
    if (Object.keys(patch).length === 0) return;
    storyUnsaved.current = {};
    track("story", setCharacterStory(character.id, patch)).catch(failed);
  };
  /** Typed in the journal; saved after a pause, on Save, or on leaving */
  const editStory = (patch: Partial<Story>) => {
    if (!seat.isMine) return;
    storyRef.current = { ...storyRef.current, ...patch };
    setStoryState(storyRef.current);
    storyUnsaved.current = { ...storyUnsaved.current, ...patch };
    clearTimeout(storyTimer.current);
    storyTimer.current = setTimeout(flushStory, NOTE_SAVE_DELAY);
  };
  useEffect(() => {
    window.addEventListener("pagehide", flushStory);
    return () => {
      window.removeEventListener("pagehide", flushStory);
      flushStory();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- flushStory only reads refs
  }, []);

  // --- Items: the character's, everywhere ----------------------------------
  const [items, setItems] = useState<Row[]>(inventory);
  const itemsRef = useRef(items);
  const changeItem = (id: number, f: (r: Row) => Row | null) => {
    const before = itemsRef.current;
    const row = before.find((r) => r.id === id);
    if (!row) return;
    const next = f(row);
    const list = before.flatMap((r) => (r.id === id ? (next ?? []) : [r]));
    itemsRef.current = list;
    setItems(list);
    const saving = next
      ? updateInventoryRow(id, { quantity: next.quantity, broken: next.broken, carried: next.carried, note: next.note })
      : deleteInventoryRow(id);
    track("items", saving).catch((e) => {
      itemsRef.current = before;
      setItems(before);
      failed(e);
    });
  };

  /** New items (the DM's); a bundle comes as its pieces. Resolves once saved */
  const addItems = async (rows: { item_id: string | null; name: string | null; quantity: number; note: string | null; bundle_id: string | null }[]) => {
    try {
      const saved = await track("items", addInventoryRows(rows.map((r) => ({ ...r, character_id: seat.characterId }))));
      const list = [...itemsRef.current.filter((r) => !saved.some((n) => n.id === r.id)), ...saved];
      itemsRef.current = list;
      setItems(list);
      return true;
    } catch (e) {
      failed(e);
      return false;
    }
  };

  // --- Ink and stickers on the pages: the owner's, saved from drawing mode ----
  const [marks, setMarks] = useState<Marks>({});
  const marksRef = useRef(marks);
  const putMarks = (next: Marks) => {
    marksRef.current = next;
    setMarks(next);
  };
  useEffect(() => {
    let live = true;
    fetchMarks(seat.campaignId, seat.characterId).then(
      (all) => live && putMarks(all),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [seat]);
  /** The pages drawing mode changed; shown at once, saved page by page. Resolves false if any failed (those go back). */
  const saveAllMarks = async (changes: Marks) => {
    if (!seat.isMine) return false;
    const before = marksRef.current;
    putMarks({ ...before, ...changes });
    const results = await Promise.allSettled(
      Object.entries(changes).map(([key, m]) =>
        track("marks", saveMarks(seat.campaignId, seat.characterId, key, m)).then(() => key),
      ),
    );
    const lost = results.flatMap((r, i) => (r.status === "rejected" ? [Object.keys(changes)[i]] : []));
    if (!lost.length) return true;
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    failed(rejected.reason);
    const back = { ...marksRef.current };
    for (const key of lost) {
      if (before[key]) back[key] = before[key];
      else delete back[key];
    }
    putMarks(back);
    return false;
  };

  // --- What the character knows: wiki entries the DMs shared ------------------
  // Reloaded whole on any change (the live event carries no adventure), a moment after it settles
  const [knowledge, setKnowledge] = useState<KnownEntry[]>([]);
  const knowledgeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reloadKnowledge = useRef(() => {});
  useEffect(() => {
    let live = true;
    reloadKnowledge.current = () =>
      fetchKnowledge(seat.characterId, seat.campaignId).then(
        (list) => live && setKnowledge(list),
        () => {},
      );
    reloadKnowledge.current();
    return () => {
      live = false;
      if (knowledgeTimer.current) clearTimeout(knowledgeTimer.current);
    };
  }, [seat.characterId, seat.campaignId]);
  const knowledgeChanged = () => {
    if (knowledgeTimer.current) clearTimeout(knowledgeTimer.current);
    knowledgeTimer.current = setTimeout(() => reloadKnowledge.current(), 500);
  };

  // --- Companions, units, organizations, ritual items: the DMs add them -------
  // Reloaded whole on any change, so the order stays the database's
  const [assets, setAssets] = useState<CharacterAsset[]>([]);
  const reloadAssets = useRef(() => {});
  useEffect(() => {
    let live = true;
    reloadAssets.current = () =>
      fetchAssets(seat.characterId).then(
        (list) => live && setAssets(list),
        () => {},
      );
    reloadAssets.current();
    return () => {
      live = false;
    };
  }, [seat.characterId]);

  // --- The journal's notes: this campaign's, the owner's to write -------------
  const [notes, setNotes] = useState<Note[]>([]);
  const notesRef = useRef(notes);
  const putNotes = (list: Note[]) => {
    notesRef.current = list;
    setNotes(list);
  };
  useEffect(() => {
    let live = true;
    fetchNotes(seat.campaignId, seat.characterId).then(
      (list) => live && putNotes(list),
      (e) => live && failed(e),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per seat
  }, [seat.campaignId, seat.characterId]);

  // Edits not saved yet, per note, and the timers that will save them
  const unsaved = useRef(new Map<number, NotePatch>());
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const flushNote = (id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    const patch = unsaved.current.get(id);
    unsaved.current.delete(id);
    // The text stays on the page if saving fails; the toast says so
    if (patch) track("notes", updateNote(id, patch)).catch(failed);
  };
  const editNote = (id: number, patch: NotePatch) => {
    if (!seat.isMine) return;
    putNotes(notesRef.current.map((n) => (n.id === id ? { ...n, ...patch } : n)));
    unsaved.current.set(id, { ...unsaved.current.get(id), ...patch });
    clearTimeout(timers.current.get(id));
    timers.current.set(
      id,
      setTimeout(() => flushNote(id), NOTE_SAVE_DELAY),
    );
  };
  // Whatever is still waiting is saved on the way out
  useEffect(() => {
    const flushAll = () => [...unsaved.current.keys()].forEach(flushNote);
    window.addEventListener("pagehide", flushAll);
    return () => {
      window.removeEventListener("pagehide", flushAll);
      flushAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- flushNote only reads refs
  }, []);
  /** A new, empty note, saved at once; resolves to it (null if it failed) */
  const addNote = async () => {
    if (!seat.isMine) return null;
    try {
      const note = await track("notes", createNote(seat.campaignId, seat.characterId));
      putNotes([...notesRef.current, note]);
      return note;
    } catch (e) {
      failed(e);
      return null;
    }
  };
  const removeNote = (id: number) => {
    if (!seat.isMine) return;
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    unsaved.current.delete(id);
    const before = notesRef.current;
    putNotes(before.filter((n) => n.id !== id));
    track("notes", deleteNote(id)).catch((e) => {
      putNotes(before);
      failed(e);
    });
  };

  /** Saves what's waiting for one note now (its Save button) */
  const saveNote = (id: number) => flushNote(id);

  // --- The notes' categories: the owner's own --------------------------------
  const [categories, setCategories] = useState<NoteCategory[]>([]);
  const categoriesRef = useRef(categories);
  const putCategories = (list: NoteCategory[]) => {
    categoriesRef.current = list;
    setCategories(list);
  };
  useEffect(() => {
    let live = true;
    fetchNoteCategories(seat.campaignId, seat.characterId).then(
      (list) => live && putCategories(list),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [seat.campaignId, seat.characterId]);
  const addCategory = async (name: string) => {
    if (!seat.isMine || !name.trim()) return null;
    try {
      const c = await createNoteCategory(seat.campaignId, seat.characterId, name);
      putCategories([...categoriesRef.current, c]);
      return c;
    } catch (e) {
      failed(e);
      return null;
    }
  };
  const renameCategory = (id: number, name: string) => {
    if (!seat.isMine || !name.trim()) return;
    const before = categoriesRef.current;
    putCategories(before.map((c) => (c.id === id ? { ...c, name: name.trim() } : c)));
    renameNoteCategory(id, name).catch((e) => {
      putCategories(before);
      failed(e);
    });
  };
  /** Its notes stay, without a category */
  const removeCategory = (id: number) => {
    if (!seat.isMine) return;
    const before = categoriesRef.current;
    const notesBefore = notesRef.current;
    putCategories(before.filter((c) => c.id !== id));
    putNotes(notesBefore.map((n) => (n.category_id === id ? { ...n, category_id: null } : n)));
    deleteNoteCategory(id).catch((e) => {
      putCategories(before);
      putNotes(notesBefore);
      failed(e);
    });
  };

  // --- The player's options in this campaign --------------------------------
  const [settings, setSettings] = useState<PlayerSettings>(() => readSettings(seat.settings));
  const changeSettings = (patch: Partial<PlayerSettings>) => {
    // The cover is the player's own: everyone else only looks at it
    if (patch.cover && !seat.isMine) return;
    const before = settings;
    setSettings({ ...before, ...patch });
    // Only the player's own seat keeps them; a DM looking on changes their view only
    if (!seat.isMine) return;
    setPlayerSettings(seat.campaignId, patch).catch((e) => {
      setSettings(before);
      failed(e);
    });
  };

  // --- Live: what others change shows here --------------------------------
  useEffect(() => {
    const { campaignId, characterId } = seat;
    const leave = joinLive((supabase) =>
      supabase
        .channel(`play-${campaignId}-${characterId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "character_play_state", filter: `character_id=eq.${characterId}` },
          (e) => {
            const row = e.new as Tables<"character_play_state">;
            if (e.eventType === "DELETE" || row.campaign_id !== campaignId || pending.current.state) return;
            const s = playStateFromRow(row);
            stateRef.current = s;
            setState(s);
          },
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "characters", filter: `id=eq.${characterId}` },
          (e) => {
            const row = e.new as Tables<"characters">;
            // The story, unless it's being typed here
            if (!pending.current.story && Object.keys(storyUnsaved.current).length === 0) {
              const next = { personality: row.personality ?? "", backstory: row.backstory ?? "" };
              if (next.personality !== storyRef.current.personality || next.backstory !== storyRef.current.backstory) {
                storyRef.current = next;
                setStoryState(next);
              }
            }
            if (pending.current.purse) return;
            const next = {
              coins: row.coins_copper ?? purseRef.current.coins,
              material: row.material ?? purseRef.current.material,
            };
            purseRef.current = next;
            setPurseState(next);
          },
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "campaign_players", filter: `campaign_id=eq.${campaignId}` },
          (e) => {
            // Only the cover follows the player; the rest are each viewer's own choices
            const row = e.new as Tables<"campaign_players">;
            if (row.player !== seat.player) return;
            const cover = readSettings(row.settings).cover;
            setSettings((s) => ({ ...s, cover }));
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "character_items", filter: `character_id=eq.${characterId}` },
          (e) => {
            if (pending.current.items) return;
            const list = itemsRef.current;
            let next: Row[];
            if (e.eventType === "DELETE") {
              next = list.filter((r) => r.id !== (e.old as Row).id);
            } else {
              const row = e.new as Row;
              next = list.some((r) => r.id === row.id) ? list.map((r) => (r.id === row.id ? row : r)) : [...list, row];
            }
            itemsRef.current = next;
            setItems(next);
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "character_assets", filter: `character_id=eq.${characterId}` },
          () => reloadAssets.current(),
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "journal_notes", filter: `character_id=eq.${characterId}` },
          (e) => {
            // The owner is the only one who writes them, and has them already
            if (seat.isMine) return;
            const list = notesRef.current;
            if (e.eventType === "DELETE") {
              putNotes(list.filter((n) => n.id !== (e.old as Note).id));
              return;
            }
            const row = e.new as Note;
            if (row.campaign_id !== campaignId) return;
            putNotes(list.some((n) => n.id === row.id) ? list.map((n) => (n.id === row.id ? row : n)) : [...list, row]);
          },
        )
        // Knowledge shared or taken back, and changes to the entries and adventures (the database sends only what this user reads)
        .on("postgres_changes", { event: "*", schema: "public", table: "wiki_knowledge", filter: `character_id=eq.${characterId}` }, knowledgeChanged)
        .on("postgres_changes", { event: "*", schema: "public", table: "wiki_entries" }, knowledgeChanged)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "adventures" }, knowledgeChanged)
        // A hidden portion learned or forgotten, or rewritten; what the party knows
        .on("postgres_changes", { event: "*", schema: "public", table: "wiki_reveals", filter: `campaign_id=eq.${campaignId}` }, knowledgeChanged)
        .on("postgres_changes", { event: "*", schema: "public", table: "wiki_secrets" }, knowledgeChanged)
        .on("postgres_changes", { event: "*", schema: "public", table: "wiki_party_notes", filter: `campaign_id=eq.${campaignId}` }, knowledgeChanged)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "journal_note_categories", filter: `character_id=eq.${characterId}` },
          (e) => {
            if (seat.isMine) return;
            const list = categoriesRef.current;
            if (e.eventType === "DELETE") {
              putCategories(list.filter((c) => c.id !== (e.old as NoteCategory).id));
              return;
            }
            const row = e.new as NoteCategory;
            if (row.campaign_id !== campaignId) return;
            putCategories(list.some((c) => c.id === row.id) ? list.map((c) => (c.id === row.id ? row : c)) : [...list, row]);
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "journal_marks", filter: `character_id=eq.${characterId}` },
          (e) => {
            // The owner draws them, and has them already
            if (seat.isMine) return;
            const row = (e.eventType === "DELETE" ? e.old : e.new) as { campaign_id: number; page_key: string; marks?: unknown };
            if (row.campaign_id !== campaignId) return;
            const next = { ...marksRef.current };
            if (e.eventType === "DELETE") delete next[row.page_key];
            else next[row.page_key] = readMarks(row.marks);
            putMarks(next);
          },
        ),
    );
    return () => {
      leave();
    };
  }, [seat]);

  return {
    seat,
    loaded,
    marks,
    saveMarks: saveAllMarks,
    state,
    set,
    /** A change worked out from the latest state, for results that land later (a die still rolling) */
    update: (change: (s: PlayState) => PlayState) => set(change(stateRef.current)),
    items,
    coins: purse.coins,
    material: purse.material,
    settings,
    roundSilver: settings.roundSilver,
    setCoins: (coins: number) => savePurse({ ...purseRef.current, coins: Math.max(0, coins) }),
    setMaterial: (material: number) => savePurse({ ...purseRef.current, material: Math.max(0, material) }),
    changeSettings,
    setRoundSilver: (roundSilver: boolean) => changeSettings({ roundSilver }),
    /** One more or one fewer; never below 0 */
    adjust: (id: number, delta: number) => changeItem(id, (r) => ({ ...r, quantity: Math.max(0, r.quantity + delta) })),
    /** Scar the item (it breaks), or mark it repaired */
    toggleBroken: (id: number) => changeItem(id, (r) => ({ ...r, broken: !r.broken })),
    toggleCarried: (id: number) => changeItem(id, (r) => ({ ...r, carried: !r.carried })),
    /** A name or anything worth remembering, shown in brackets after the item */
    setItemNote: (id: number, note: string) => changeItem(id, (r) => ({ ...r, note: note.trim() || null })),
    remove: (id: number) => changeItem(id, () => null),
    addItems,
    personality: story.personality,
    backstory: story.backstory,
    editStory,
    saveStory: flushStory,
    knowledge,
    assets,
    notes,
    addNote,
    editNote,
    saveNote,
    removeNote,
    categories,
    addCategory,
    renameCategory,
    removeCategory,
  };
};

export type PlayStore = ReturnType<typeof usePlaySession>;

const Context = createContext<PlayStore | null>(null);

/** Loads a seat's play and shares it with everything inside */
export const PlaySession: React.FC<Parameters<typeof usePlaySession>[0] & { children: React.ReactNode }> = ({
  children,
  ...props
}) => {
  const store = usePlaySession(props);
  return <Context.Provider value={store}>{children}</Context.Provider>;
};

/** What can be done with a character's items */
export type ItemsApi = Pick<PlayStore, "adjust" | "toggleBroken" | "toggleCarried" | "setItemNote" | "remove" | "addItems">;

/** Another character's items than the open one's: the DM's inventory applets */
const ItemsContext = createContext<ItemsApi | null>(null);
export const ItemsProvider = ItemsContext.Provider;

/** The items the controls change: those of the nearest ItemsProvider, otherwise the open character's */
export const useItems = (): ItemsApi => {
  const own = useContext(ItemsContext);
  const store = useContext(Context);
  const api = own ?? store;
  if (!api) throw new Error("useItems outside PlaySession and ItemsProvider");
  return api;
};

/** The store, or null outside a play session (e.g. on the character sheet) */
export const usePlayMaybe = () => useContext(Context);

/** The store and what can be done with it */
export const usePlay = () => {
  const store = useContext(Context);
  if (!store) throw new Error("usePlay outside PlaySession");
  return store;
};
