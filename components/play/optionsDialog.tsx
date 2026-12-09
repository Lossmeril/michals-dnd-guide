"use client";

// The player's options in a campaign: things that would only clutter the
// book. Round silver for now; the book's leather, leaf and cover text later.

import Modal from "@/components/ui/modal";
import Alert from "@/components/ui/alert";
import { useDict } from "@/lib/i18n/client";
import CoinIcon from "./coinIcon";
import { usePlay } from "./playStore";
import { AppearancePicker } from "@/components/game/appearancePicker";

const OptionsDialog: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const dict = useDict();
  const t = dict.play;
  const play = usePlay();
  return (
    <Modal
      tone="dark"
      size="sm"
      isOpen={isOpen}
      onClose={onClose}
      title={t.options}
      description={play.seat.isMine ? t.optionsIntro : undefined}
      bodyClassName="flex flex-col gap-4"
    >
      {!play.seat.isMine && <Alert tone="dark">{t.optionsNotYours}</Alert>}
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={play.settings.roundSilver}
          onChange={(e) => play.changeSettings({ roundSilver: e.target.checked })}
          className="mt-1 accent-zinc-100"
        />
        <span className="flex flex-col gap-1">
          <span className="flex items-center gap-2 font-medium text-zinc-100">
            <CoinIcon coin="rs" size={18} /> {t.roundSilver}
          </span>
          <span className="text-zinc-400">{t.roundSilverHint}</span>
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={play.settings.diceAnimation}
          onChange={(e) => play.changeSettings({ diceAnimation: e.target.checked })}
          className="mt-1 accent-zinc-100"
        />
        <span className="flex flex-col gap-1">
          <span className="font-medium text-zinc-100">{dict.dice.animation}</span>
          <span className="text-zinc-400">{dict.dice.animationHint}</span>
        </span>
      </label>
      <section className="flex flex-col gap-3 border-t border-line pt-4">
        <div>
          <p className="font-medium text-zinc-100">{dict.site.appearance}</p>
          <p className="text-sm text-zinc-400">{dict.site.appearanceHint}</p>
        </div>
        <AppearancePicker />
      </section>
    </Modal>
  );
};

export default OptionsDialog;
