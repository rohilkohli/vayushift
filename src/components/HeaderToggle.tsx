"use client";
import { Icon } from "./Icon";

interface Props {
  icon: string;
  label: string;
  pressed: boolean;
  onToggle: () => void;
  /** Show the label next to the icon on very wide screens. */
  wideLabel?: boolean;
}

/** An on/off button in the header: the label is its accessible name, and aria-pressed says whether it is on. */
export function HeaderToggle({ icon, label, pressed, onToggle, wideLabel }: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      className="pill whitespace-nowrap !px-3 !text-[11px]"
    >
      <Icon name={icon} />
      {wideLabel && <span className="hidden 2xl:inline">{label}</span>}
    </button>
  );
}
