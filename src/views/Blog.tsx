import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { fetchBlogPosts, type BlogPost } from "../lib/dbService";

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

function PostCover({ post }: { post: BlogPost }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative aspect-[3/2] overflow-hidden bg-paper-warm">
      {post.coverUrl && !failed ? (
        <img
          src={post.coverUrl}
          alt={`Ảnh bìa bài viết: ${post.title}`}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <div
          role="img"
          aria-label={`Ảnh bìa đang được cập nhật cho bài viết: ${post.title}`}
          className="absolute inset-0 grid place-items-center border border-ink/10"
        >
          <span className="label text-ink/50">ẢNH BÌA BÀI VIẾT · 3:2</span>
        </div>
      )}
    </div>
  );
}

function PostMeta({ post }: { post: BlogPost }) {
  const publishedDate = formatPublishedDate(post.publishedAt);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/55">
      {publishedDate && <time dateTime={post.publishedAt}>{publishedDate}</time>}
      {publishedDate && post.readMinutes > 0 && <span aria-hidden="true">·</span>}
      {post.readMinutes > 0 && <span>{post.readMinutes} phút đọc</span>}
    </div>
  );
}

export default function Blog() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [activeTopic, setActiveTopic] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setPosts(await fetchBlogPosts());
    } catch {
      setLoadError("Chưa thể tải bài viết. Vui lòng thử lại.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const topics = useMemo(
    () => Array.from(new Set(posts.map((post) => post.topic).filter(Boolean))),
    [posts],
  );
  const visiblePosts = useMemo(
    () =>
      activeTopic === "all"
        ? posts
        : posts.filter((post) => post.topic === activeTopic),
    [activeTopic, posts],
  );
  const [featuredPost, ...otherPosts] = visiblePosts;

  return (
    <main className="bg-paper text-ink">
      <section className="mx-auto max-w-7xl px-5 pb-10 pt-12 md:px-8 md:pt-16">
        <div className="grid gap-8 border-b border-ink/15 pb-10 md:grid-cols-[1.25fr_.75fr] md:items-end md:pb-12">
          <div>
            <p className="label text-brand">TÍ COOLTURE / BLOG</p>
            <h1
              id="blog-title"
              className="display mt-5 max-w-[11ch] text-[clamp(3.2rem,8vw,7.25rem)] leading-[.9] text-brand-deep"
            >
              Chuyện sau mỗi món đồ
            </h1>
          </div>
          <div className="max-w-md pb-1 md:justify-self-end">
            <span aria-hidden="true" className="mb-5 block h-1 w-14 bg-wave" />
            <p className="text-sm leading-7 text-ink/70">
              Những câu chuyện về thủ công, thương hiệu độc lập và những điểm dừng
              đáng nhớ — được Tí tuyển chọn.
            </p>
            <a
              href="#blog-list"
              className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-deep underline decoration-brand/30 underline-offset-4 transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
            >
              Đọc các câu chuyện
              <ArrowDown aria-hidden="true" className="h-4 w-4" />
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-5 text-[11px] font-medium tracking-[0.12em] text-ink/50">
          <span>THỦ CÔNG · THƯƠNG HIỆU · ĐIỂM ĐẾN</span>
          {!isLoading && !loadError && <span>{posts.length} bài viết</span>}
        </div>
      </section>

      <section
        id="blog-list"
        aria-labelledby="blog-list-title"
        className="scroll-mt-24 border-y border-ink/10 bg-paper-warm px-5 py-10 md:px-8 md:py-14"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-5 border-b border-ink/12 pb-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="label text-brand">TỪ BLOG</p>
              <h2 id="blog-list-title" className="mt-2 text-2xl font-semibold">
                Bài viết
              </h2>
            </div>

            {topics.length > 0 && (
              <div
                role="group"
                aria-label="Lọc bài viết theo chủ đề"
                className="flex flex-wrap gap-2"
              >
                {["all", ...topics].map((topic) => {
                  const selected = activeTopic === topic;
                  return (
                    <button
                      key={topic}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setActiveTopic(topic)}
                      className={`min-h-11 rounded-full border px-4 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                        selected
                          ? "border-brand bg-brand text-paper"
                          : "border-ink/15 bg-paper text-ink/70 hover:border-brand/50 hover:text-brand-deep"
                      }`}
                    >
                      {topic === "all" ? "Tất cả" : topic}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {isLoading ? (
            <p role="status" className="py-16 text-center text-sm text-ink/60">
              Đang tải bài viết…
            </p>
          ) : loadError ? (
            <div role="alert" className="py-16 text-center">
              <p className="text-sm text-ink/70">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadPosts()}
                className="mt-4 inline-flex min-h-11 items-center rounded-full border border-brand px-5 text-sm font-semibold text-brand-deep transition-colors hover:bg-brand hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Thử tải lại
              </button>
            </div>
          ) : featuredPost ? (
            <div className="pt-7">
              <article
                key={featuredPost.id}
                className="grid overflow-hidden border border-ink/10 bg-paper md:grid-cols-[1.08fr_.92fr]"
              >
                <PostCover post={featuredPost} />
                <div className="flex flex-col justify-between gap-8 p-6 md:p-9">
                  <div>
                    <p className="label text-brand-deep">
                      {featuredPost.topic || "BLOG"}
                    </p>
                    <h3 className="display mt-5 text-[clamp(2rem,4vw,3.8rem)] leading-[.98] text-ink">
                      {featuredPost.title}
                    </h3>
                    {featuredPost.excerpt && (
                      <p className="mt-5 max-w-prose text-sm leading-7 text-ink/65">
                        {featuredPost.excerpt}
                      </p>
                    )}
                  </div>
                  <PostMeta post={featuredPost} />
                </div>
              </article>

              {otherPosts.length > 0 && (
                <div className="mt-7 grid gap-5 md:grid-cols-2">
                  {otherPosts.map((post) => (
                    <article
                      key={post.id}
                      className="grid overflow-hidden border border-ink/10 bg-paper sm:grid-cols-[.9fr_1.1fr]"
                    >
                      <PostCover post={post} />
                      <div className="flex flex-col justify-between gap-5 p-5">
                        <div>
                          <p className="label text-brand-deep">
                            {post.topic || "BLOG"}
                          </p>
                          <h3 className="mt-3 text-lg font-semibold leading-snug">
                            {post.title}
                          </h3>
                          {post.excerpt && (
                            <p className="mt-3 text-sm leading-6 text-ink/65">
                              {post.excerpt}
                            </p>
                          )}
                        </div>
                        <PostMeta post={post} />
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center">
              <p className="text-sm text-ink/65">
                Chưa có bài viết trong chủ đề này.
              </p>
              {activeTopic !== "all" && (
                <button
                  type="button"
                  onClick={() => setActiveTopic("all")}
                  className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand-deep underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Xem tất cả bài viết
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="bg-brand-deep px-5 py-12 text-paper md:px-8 md:py-16">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="label text-white/65">ĐI TỪ CÂU CHUYỆN ĐẾN ĐIỂM ĐẾN</p>
            <h2 className="display mt-3 max-w-[15ch] text-3xl leading-tight md:text-5xl">
              Khám phá những góc phố của Tí
            </h2>
          </div>
          <Link
            to="/discover"
            className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start border-b border-white/40 pb-1 text-sm font-semibold text-paper transition-colors hover:border-wave hover:text-wave focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wave sm:self-auto"
          >
            Đi khám phá
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
