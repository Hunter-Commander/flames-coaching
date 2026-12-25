import Link from "next/link";
import { Icon } from "./icon";

/** The way back, above a page's title. */
export const Back = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="back"><Icon name="back" className="size-4" weight={2.6} />{children}</Link>;
