import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

type MarkdownContentProps = {
  content: string;
  variant?: "chat" | "report";
};

export default function MarkdownContent({
  content,
  variant = "chat",
}: MarkdownContentProps) {
  const isReport = variant === "report";
  const components: Components = {
    h1: ({ children }) => (
      <h1
        className={`font-heading font-extrabold tracking-tight text-secondary ${
          isReport ? "mb-3 text-xl" : "mb-2 text-base"
        }`}
      >
        {children}
      </h1>
    ),
    h2: ({ children }) => (
      <h2
        className={`font-heading font-extrabold tracking-tight text-secondary ${
          isReport ? "mb-2 mt-6 text-lg first:mt-0" : "mb-1.5 mt-3 text-sm"
        }`}
      >
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3
        className={`font-heading font-bold text-secondary ${
          isReport ? "mb-2 mt-5 text-base" : "mb-1 mt-2 text-sm"
        }`}
      >
        {children}
      </h3>
    ),
    p: ({ children }) => (
      <p className={isReport ? "mb-3 last:mb-0" : "mb-2 last:mb-0"}>
        {children}
      </p>
    ),
    strong: ({ children }) => (
      <strong className="font-bold text-secondary">{children}</strong>
    ),
    em: ({ children }) => <em className="italic">{children}</em>,
    ul: ({ children }) => (
      <ul
        className={`list-disc space-y-1 pl-5 marker:text-brand-orange-ink ${
          isReport ? "mb-4" : "mb-2"
        }`}
      >
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol
        className={`list-decimal space-y-1 pl-5 marker:font-semibold marker:text-brand-orange-ink ${
          isReport ? "mb-4" : "mb-2"
        }`}
      >
        {children}
      </ol>
    ),
    li: ({ children }) => <li className="ps-0.5">{children}</li>,
    blockquote: ({ children }) => (
      <blockquote className="my-3 border-l-2 border-brand-orange pl-3 text-secondary/75">
        {children}
      </blockquote>
    ),
    code: ({ children, className }) => (
      <code
        className={`rounded-md bg-secondary/7 px-1.5 py-0.5 font-mono text-[0.9em] text-secondary ${
          className ?? ""
        }`}
      >
        {children}
      </code>
    ),
    pre: ({ children }) => (
      <pre className="my-3 overflow-x-auto rounded-xl bg-secondary/5 p-3 text-xs leading-relaxed">
        {children}
      </pre>
    ),
    a: ({ children, href }) => (
      <a
        href={href}
        target="_blank"
        rel="noreferrer noopener"
        className="font-semibold text-brand-orange-ink underline decoration-brand-orange/50 underline-offset-2 transition-colors hover:text-brand"
      >
        {children}
      </a>
    ),
    table: ({ children }) => (
      <div className="my-4 max-w-full overflow-x-auto rounded-xl border border-secondary/10">
        <table className="w-full min-w-max border-collapse text-left text-xs sm:text-sm">
          {children}
        </table>
      </div>
    ),
    thead: ({ children }) => (
      <thead className="bg-brand/6 text-secondary">{children}</thead>
    ),
    th: ({ children }) => (
      <th className="border-b border-secondary/10 px-3 py-2.5 font-heading font-bold sm:px-4">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="border-b border-secondary/8 px-3 py-2.5 align-top last:border-b-0 sm:px-4">
        {children}
      </td>
    ),
    tr: ({ children }) => (
      <tr className="even:bg-secondary/2.5">{children}</tr>
    ),
    hr: () => <hr className="my-4 border-secondary/10" />,
  };

  return (
    <div
      className={`min-w-0 wrap-break-word ${
        isReport
          ? "text-sm leading-7 text-secondary/85 sm:text-[15px]"
          : "text-sm leading-relaxed text-secondary"
      }`}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
