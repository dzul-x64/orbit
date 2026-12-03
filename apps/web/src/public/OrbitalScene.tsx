import type { JSX } from "@solidjs/web";
import { FileText, Users, Workflow, LogIn } from "@lucide/solid";
import type { Destination } from "./orbit";
import { pubStars } from "../styles/public.styles";

const stars = Array.from({ length: 100 }, (_, i) => ({
  x: (i * 73.117) % 1000, y: (i * 39.173) % 720, opacity: .15 + i % 7 * .1, r: i % 9 === 0 ? 1.35 : .55,
}));

export function Starfield(): JSX.Element {
  return (
    <svg class={pubStars} viewBox="0 0 1000 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {stars.map((star) => <circle cx={star.x} cy={star.y} r={star.r} opacity={star.opacity} />)}
    </svg>
  );
}

export function SatelliteMark(props: { number: Destination["number"] }): JSX.Element {
  const Comp = props.number === "01" ? FileText : props.number === "02" ? Users : props.number === "03" ? Workflow : LogIn;
  return <Comp size={40} aria-hidden="true" />;
}
