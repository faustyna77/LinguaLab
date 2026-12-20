export type AvatarState = "idle" | "listening" | "thinking" | "speaking";
const labels: Record<AvatarState, string> = {
  idle: "Avatar tutora AI czeka na Ciebie", listening: "Avatar tutora AI słucha", thinking: "Avatar tutora AI myśli", speaking: "Avatar tutora AI mówi",
};
export function Avatar({ state }: { state: AvatarState }) {
  return <div className="avatar" data-state={state} role="img" aria-label={labels[state]}>
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle className="avatar-ring" cx="100" cy="100" r="94" />
      <circle className="avatar-face" cx="100" cy="106" r="64" />
      <path className="avatar-hair" d="M36 104C32 52 68 22 102 22c36 0 66 30 62 82-10-30-30-46-62-46S46 74 36 104Z" />
      <g className="avatar-eyes"><ellipse className="avatar-eye" cx="78" cy="104" rx="7" ry="9" /><ellipse className="avatar-eye" cx="122" cy="104" rx="7" ry="9" /></g>
      <path className="avatar-brow" d="M66 86q12-9 24-2M110 84q12-7 24 2" />
      <circle className="avatar-cheek" cx="64" cy="124" r="8" /><circle className="avatar-cheek" cx="136" cy="124" r="8" />
      <path className="avatar-smile" d="M82 128q18 18 36 0" />
      <ellipse className="avatar-mouth" cx="100" cy="134" rx="13" ry="9" />
      <g className="avatar-dots"><circle cx="82" cy="52" r="5" /><circle cx="100" cy="46" r="5" /><circle cx="118" cy="52" r="5" /></g>
      <path className="avatar-headband" d="M30 112a70 70 0 0 1 140 0" />
      <rect className="avatar-ear" x="22" y="102" width="16" height="36" rx="8" /><rect className="avatar-ear" x="162" y="102" width="16" height="36" rx="8" />
    </svg>
  </div>;
}
