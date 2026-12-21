import type { Locale } from "@/lib/types";

export interface HomeTopic {
  label: string;
  query: string;
}

/** Related fields shown as chips under the homepage search box. */
export const HOME_TOPICS: Record<Locale, HomeTopic[]> = {
  id: [
    { label: "Ekonomi syariah", query: "ekonomi syariah" },
    { label: "Pendidikan", query: "pendidikan" },
    { label: "Kesehatan", query: "kesehatan" },
    { label: "Hukum", query: "hukum" },
    { label: "Teknologi informasi", query: "teknologi informasi" },
    { label: "Pertanian", query: "pertanian" },
  ],
  en: [
    { label: "Islamic economics", query: "islamic economics" },
    { label: "Education", query: "education" },
    { label: "Health", query: "health" },
    { label: "Law", query: "law" },
    { label: "Information technology", query: "information technology" },
    { label: "Agriculture", query: "agriculture" },
  ],
};

export const HOME_TOPIC_LABEL: Record<Locale, string> = {
  id: "Bidang terkait",
  en: "Related fields",
};
