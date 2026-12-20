export type AvatarState = "idle" | "listening" | "thinking" | "speaking";
export type Look = { id: string; label: string; skin: string; hair: string; band: string; style: "short" | "long" | "bun" | "robot" };
export const looks: Look[] = [
  { id: "ola", label: "Ola", skin: "#fcd9b8", hair: "#26334f", band: "#2459df", style: "short" },
  { id: "zoe", label: "Zoe", skin: "#9a6240", hair: "#1c1820", band: "#e0457b", style: "long" },
  { id: "max", label: "Max", skin: "#d9a273", hair: "#b5521e", band: "#20a37a", style: "short" },
  { id: "nina", label: "Nina", skin: "#f6d2b8", hair: "#d9a441", band: "#7c4dff", style: "bun" },
  { id: "echo", label: "Echo", skin: "#cfd8e6", hair: "#8795ab", band: "#2459df", style: "robot" },
];
const labels: Record<AvatarState, string> = {
  idle: "czeka na Ciebie", listening: "słucha", thinking: "myśli", speaking: "mówi",
};
const hair: Record<Look["style"], string> = {
  short: "M36 104C32 52 68 22 102 22c36 0 66 30 62 82-10-30-30-46-62-46S46 74 36 104Z",
  long: "M30 150C20 70 52 22 102 22c50 0 82 48 70 128-6-14-8-30-10-46-10-30-30-46-60-46S52 74 42 104c-2 16-6 32-12 46Z",
  bun: "M36 104C32 52 68 26 102 26c36 0 66 26 62 78-10-30-30-46-62-46S46 74 36 104Z",
  robot: "",
};
export function Avatar({ state, look = looks[0] }: { state: AvatarState; look?: Look }) {
  const style = { "--skin": look.skin, "--hair": look.hair, "--band": look.band } as React.CSSProperties;
  return <div className="avatar" data-state={state} data-look={look.style} style={style} role="img" aria-label={`Avatar ${look.label} ${labels[state]}`}>
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle className="avatar-ring" cx="100" cy="100" r="94" />
      {look.style === "robot" && <g className="avatar-antenna"><path d="M100 44V22" /><circle cx="100" cy="18" r="7" /></g>}
      {look.style === "bun" && <circle className="avatar-hair" cx="100" cy="24" r="17" />}
      <circle className="avatar-face" cx="100" cy="106" r="64" />
      {hair[look.style] && <path className="avatar-hair" d={hair[look.style]} />}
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
