import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PortableText, type PortableTextComponents } from "@portabletext/react";
import type { TypedObject } from "@portabletext/types";
import {
  fetchBlogPostBySlug,
  fetchBlogPosts,
  type BlogPost,
} from "../lib/dbService";
import { urlForSanityImage } from "../lib/sanityClient";

const DATE_FORMATTER = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "long",
  year: "numeric",
});

function formatPublishedDate(publishedAt: string): string | null {
  if (!publishedAt) return null;
  const date = new Date(publishedAt);
  return Number.isNaN(date.getTime()) ? null : DATE_FORMATTER.format(date);
}

const portableTextComponents: PortableTextComponents = {
  block: {
    h1: ({ children }) => (
      <h2 className="mt-10 mb-4 text-3xl font-semibold leading-tight text-ink">
        {children}
      </h2>
    ),
    h2: ({ children }) => (
      <h2 className="mt-10 mb-4 text-2xl font-semibold leading-snug text-ink md:text-3xl">
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className="mt-8 mb-3 text-xl font-semibold leading-snug text-ink">
        {children}
      </h3>
    ),
    h4: ({ children }) => (
      <h4 className="mt-6 mb-2 text-lg font-semibold text-ink">{children}</h4>
    ),
    blockquote: ({ children }) => (
      <blockquote className="my-8 border-l-4 border-brand bg-paper-warm px-6 py-4 text-base italic leading-relaxed text-ink/85">
        {children}
      </blockquote>
    ),
    normal: ({ children }) => (
      <p className="mb-5 text-base leading-8 text-ink/85">{children}</p>
    ),
  },
  list: {
    bullet: ({ children }) => (
      <ul className="mb-6 list-disc space-y-2 pl-6 text-base leading-8 text-ink/85">
        {children}
      </ul>
    ),
    number: ({ children }) => (
      <ol className="mb-6 list-decimal space-y-2 pl-6 text-base leading-8 text-ink/85">
        {children}
      </ol>
    ),
  },
  marks: {
    strong: ({ children }) => (
      <strong className="font-semibold text-ink">{children}</strong>
    ),
    em: ({ children }) => <em className="italic">{children}</em>,
    code: ({ children }) => (
      <code className="rounded bg-paper-warm px-1.5 py-0.5 text-sm text-brand-deep">
        {children}
      </code>
    ),
    link: ({ children, value }) => {
      const href = typeof value?.href === "string" ? value.href : "#";
      const isExternal = href.startsWith("http");
      return (
        <a
          href={href}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noreferrer noopener" : undefined}
          className="font-medium text-brand-deep underline decoration-brand/40 underline-offset-4 transition-colors hover:text-brand"
        >
          {children}
        </a>
      );
    },
  },
  types: {
    image: ({ value }) => {
      if (!value?.asset) return null;
      let src = "";
      try {
        src = urlForSanityImage(value).width(1200).fit("max").url();
      } catch {
        src = value.asset.url ?? "";
      }
      if (!src) return null;

      return (
        <figure className="my-8 overflow-hidden border border-ink/10 bg-paper-warm">
          <img
            src={src}
            alt={value.alt || ""}
            loading="lazy"
            className="h-auto w-full object-cover"
          />
          {value.caption && (
            <figcaption className="border-t border-ink/10 px-4 py-2.5 text-xs text-ink/60">
              {value.caption}
            </figcaption>
          )}
        </figure>
      );
    },
  },
};

export default function BlogPostDetail() {
  const { slug = "" } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<BlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadPost = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [current, allPosts] = await Promise.all([
        fetchBlogPostBySlug(slug),
        fetchBlogPosts().catch(() => [] as BlogPost[]),
      ]);
      setPost(current);
      setRelatedPosts(
        allPosts.filter((item) => item.slug !== slug).slice(0, 3),
      );
    } catch {
      setLoadError("Chưa thể tải bài viết. Vui lòng thử lại.");
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadPost();
  }, [loadPost]);

  if (isLoading) {
    return (
      <main className="bg-paper px-5 py-24 text-ink md:px-8">
        <p role="status" className="mx-auto max-w-3xl text-center text-sm text-ink/60">
          Đang tải bài viết…
        </p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="bg-paper px-5 py-24 text-ink md:px-8">
        <div role="alert" className="mx-auto max-w-3xl text-center">
          <p className="text-sm text-ink/70">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadPost()}
            className="mt-4 inline-flex min-h-11 items-center rounded-full border border-brand px-5 text-sm font-semibold text-brand-deep transition-colors hover:bg-brand hover:text-paper"
          >
            Thử tải lại
          </button>
        </div>
      </main>
    );
  }

  if (!post) {
    return (
      <main className="bg-paper px-5 py-24 text-ink md:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="label text-brand">TÍ COOLTURE / BLOG</p>
          <h1 className="mt-4 text-3xl font-semibold text-ink">
            Không tìm thấy bài viết
          </h1>
          <p className="mt-3 text-sm text-ink/65">
            Bài viết có thể đã được gỡ hoặc đường dẫn chưa chính xác.
          </p>
          <Link
            to="/blog"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-brand px-6 text-sm font-semibold text-brand-deep transition-colors hover:bg-brand hover:text-paper"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Quay lại trang Blog
          </Link>
        </div>
      </main>
    );
  }

  const publishedDate = formatPublishedDate(post.publishedAt);

  return (
    <main className="bg-paper text-ink">
      <article className="mx-auto max-w-4xl px-5 pb-16 pt-10 md:px-8 md:pt-14">
        <Link
          to="/blog"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink/65 transition-colors hover:text-brand-deep"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Tất cả bài viết
        </Link>

        <header className="mt-6 border-b border-ink/12 pb-8">
          <p className="label text-brand">{post.topic || "BLOG"}</p>
          <h1 className="mt-4 text-3xl font-semibold leading-tight text-ink md:text-5xl md:leading-[1.12]">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="mt-5 text-lg leading-relaxed text-ink/70">
              {post.excerpt}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/55">
            {post.author && (
              <span className="font-medium text-ink/80">{post.author}</span>
            )}
            {post.author && (publishedDate || post.readMinutes > 0) && (
              <span aria-hidden="true">·</span>
            )}
            {publishedDate && (
              <time dateTime={post.publishedAt}>{publishedDate}</time>
            )}
            {publishedDate && post.readMinutes > 0 && (
              <span aria-hidden="true">·</span>
            )}
            {post.readMinutes > 0 && <span>{post.readMinutes} phút đọc</span>}
          </div>
        </header>

        {post.coverUrl && (
          <div className="mt-8 overflow-hidden border border-ink/10 bg-paper-warm">
            <img
              src={post.coverUrl}
              alt={post.coverAlt || `Ảnh bìa bài viết: ${post.title}`}
              className="aspect-[16/9] w-full object-cover"
            />
          </div>
        )}

        <div className="mx-auto mt-10 max-w-3xl">
          {Array.isArray(post.body) && post.body.length > 0 ? (
            <PortableText
              value={post.body as TypedObject[]}
              components={portableTextComponents}
            />
          ) : (
            <p className="text-base leading-8 text-ink/65">
              Nội dung bài viết đang được cập nhật.
            </p>
          )}
        </div>
      </article>

      {relatedPosts.length > 0 && (
        <section className="border-t border-ink/10 bg-paper-warm px-5 py-12 md:px-8 md:py-16">
          <div className="mx-auto max-w-7xl">
            <div className="flex items-end justify-between gap-4 border-b border-ink/12 pb-5">
              <div>
                <p className="label text-brand">ĐỌC TIẾP</p>
                <h2 className="mt-2 text-2xl font-semibold">Bài viết khác</h2>
              </div>
              <Link
                to="/blog"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-deep hover:text-brand"
              >
                Xem tất cả
                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-7 grid gap-6 md:grid-cols-3">
              {relatedPosts.map((item) => (
                <Link
                  key={item.id}
                  to={`/blog/${item.slug}`}
                  className="group overflow-hidden border border-ink/10 bg-paper transition-colors hover:border-brand/40"
                >
                  <div className="relative aspect-[3/2] overflow-hidden bg-paper-warm">
                    {item.coverUrl ? (
                      <img
                        src={item.coverUrl}
                        alt={item.coverAlt || `Ảnh bìa bài viết: ${item.title}`}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center">
                        <span className="label text-ink/45">BLOG</span>
                      </div>
                    )}
                  </div>
                  <div className="p-5">
                    <p className="label text-brand-deep">
                      {item.topic || "BLOG"}
                    </p>
                    <h3 className="mt-2 text-lg font-semibold leading-snug group-hover:text-brand-deep">
                      {item.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
