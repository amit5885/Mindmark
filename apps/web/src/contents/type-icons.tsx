import type { ContentType } from "@mindmark/shared";
import { FileText, Newspaper } from "lucide-react";
import type { ReactNode } from "react";
import { XLogo, YoutubeLogo } from "../components/icons/BrandIcons";

/** The icon for each card type, at the size the caller asks for. */
export const TYPE_ICONS: Record<ContentType, (className: string) => ReactNode> = {
  twitter: (c) => <XLogo className={c} />,
  youtube: (c) => <YoutubeLogo className={c} />,
  article: (c) => <Newspaper className={c} aria-hidden="true" />,
  document: (c) => <FileText className={c} aria-hidden="true" />,
};
