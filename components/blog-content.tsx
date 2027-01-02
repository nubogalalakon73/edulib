import Link from "next/link";
import { parseInline, type BlogBlock } from "@/lib/blog/posts";
import { BlogInfographic } from "@/components/blog-infographic";

function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((segment, index) =>
        segment.kind === "link"
          ? segment.external
            ? <a key={index} href={segment.href} target="_blank" rel="noopener noreferrer" className="text-link">{segment.text}</a>
            : <Link key={index} href={segment.href} className="text-link">{segment.text}</Link>
          : <span key={index}>{segment.text}</span>,
      )}
    </>
  );
}

/** Renders an article body; headings use the agreed Manrope Bold tokens. */
export function BlogContent({ blocks }: { blocks: BlogBlock[] }) {
  return (
    <div className="prose-edu">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "h2":
            return <h2 key={index} className="mt-10 font-heading text-xl font-bold tracking-[-0.03em] text-ink">{block.text}</h2>;
          case "h3":
            return <h3 key={index} className="mt-6 font-heading text-[17px] font-bold tracking-[-0.02em] text-ink">{block.text}</h3>;
          case "ul":
            return <ul key={index}>{block.items.map(item => <li key={item}><Inline text={item} /></li>)}</ul>;
          case "ol":
            return (
              <ol key={index} className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-7 text-charcoal">
                {block.items.map(item => <li key={item}><Inline text={item} /></li>)}
              </ol>
            );
          case "infographic":
            return <BlogInfographic key={index} src={block.src} title={block.title} />;
          case "closing":
            return (
              <p key={index} className="!mt-8 border-l-4 border-orange pl-4 text-[16px] font-semibold leading-7 text-ink">
                <Inline text={block.text} />
              </p>
            );
          default:
            return <p key={index}><Inline text={block.text} /></p>;
        }
      })}
    </div>
  );
}
