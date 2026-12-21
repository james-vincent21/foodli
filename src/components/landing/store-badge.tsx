import { AppStoreIcon, GooglePlayIcon } from "@/components/icons/store-icons";

const stores = {
  apple: { Icon: AppStoreIcon, small: "Download on the", big: "App Store" },
  google: { Icon: GooglePlayIcon, small: "Get it on", big: "Google Play" },
} as const;

type Props = { store: keyof typeof stores; href?: string };

/** Store badge. Without an href it renders as a non-link, for before the app is published. */
export function StoreBadge({ store, href }: Props) {
  const { Icon, small, big } = stores[store];
  const content = (
    <>
      <Icon className="size-8 shrink-0" />
      <span className="flex flex-col leading-tight">
        <span className="text-[11px] font-medium text-white/75">{small}</span>
        <span className="text-lg font-semibold tracking-tight">{big}</span>
      </span>
    </>
  );
  const className =
    "inline-flex h-14 items-center gap-3 rounded-2xl bg-black px-4 pr-5 text-white ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/20";

  return href ? (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {content}
    </a>
  ) : (
    <span className={className} aria-label={`${big} (coming soon)`}>
      {content}
    </span>
  );
}
