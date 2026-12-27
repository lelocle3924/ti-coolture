import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { fetchBlogPosts, type BlogPost } from "../lib/dbService";
import { useReducedMotion } from "../lib/useAutoHideChrome";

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

function PostCover({
  post,
  className = "aspect-[3/2]",
}: {
  post: BlogPost;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-paper-warm ${className}`}>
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

function PostCarousel({ posts }: { posts: BlogPost[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced || posts.length < 2) return;

    const timer = window.setInterval(() => {
      const track = trackRef.current;
      if (!track) return;

      const lane = track.firstElementChild as HTMLElement | null;
      const firstCard = lane?.firstElementChild as HTMLElement | null;
      if (!lane || !firstCard) return;

      const gap = Number.parseFloat(window.getComputedStyle(lane).columnGap) || 0;
      const maxScroll = track.scrollWidth - track.clientWidth;
      const atEnd = track.scrollLeft >= maxScroll - 2;

      if (atEnd) {
        track.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        track.scrollBy({
          left: firstCard.offsetWidth + gap,
          behavior: "smooth",
        });
      }
    }, 5000);

    return () => window.clearInterval(timer);
  }, [posts, reduced]);

  return (
    <div
      ref={trackRef}
      role="region"
      aria-label="Danh sách bài viết"
      tabIndex={0}
      className="w-full overflow-x-auto scroll-smooth pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ scrollSnapType: "x mandatory" }}
    >
      <div className="flex w-full gap-0">
        {posts.map((post) => (
          <article
            key={post.id}
            className="w-full flex-none overflow-hidden border border-ink/10 bg-paper"
            style={{ scrollSnapAlign: "start" }}
          >
            <Link to={`/blog/${post.slug}`} className="group block relative">
              <PostCover post={post} className="aspect-video" />
              <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 bg-ink/70 px-4 py-3 backdrop-blur-sm">
                <p className="label text-center text-paper/85">
                  {post.topic || "BLOG"}
                </p>
                <p className="line-clamp-1 text-center text-sm font-medium text-paper group-hover:underline">
                  {post.title}
                </p>
              </div>
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}

function PostGrid({ posts }: { posts: BlogPost[] }) {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => (
        <article
          key={post.id}
          className="overflow-hidden border border-ink/10 bg-paper transition-colors hover:border-brand/40"
        >
          <Link to={`/blog/${post.slug}`} className="group block h-full">
            <PostCover post={post} />
            <div className="flex min-h-[12rem] flex-col justify-between gap-5 p-5">
              <div>
                <p className="label text-brand-deep">
                  {post.topic || "BLOG"}
                </p>
                <h3 className="mt-3 text-lg font-semibold leading-snug transition-colors group-hover:text-brand-deep">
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
          </Link>
        </article>
      ))}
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
  return (
    <main className="bg-paper text-ink">
      <section className="mx-auto max-w-7xl px-5 pb-10 pt-12 md:px-8 md:pt-16">
        <div className="grid gap-8 border-b border-ink/15 pb-10 md:grid-cols-[.82fr_1.18fr] md:items-center md:pb-12">
          <div>
            <p className="label text-brand">TÍ COOLTURE / BLOG</p>
            <h1
              id="blog-title"
              className="display mt-5 max-w-[11ch] text-[clamp(3.2rem,8vw,7.25rem)] leading-[.9] text-brand-deep"
            >
              Chuyện sau mỗi món đồ
            </h1>
            <span aria-hidden="true" className="mb-5 mt-7 block h-1 w-14 bg-wave" />
            <p className="max-w-xl text-sm leading-7 text-ink/70">
              Những câu chuyện về thủ công, thương hiệu độc lập và những điểm dừng
              đáng nhớ — được Tí tuyển chọn.
            </p>
          </div>

          {!isLoading && !loadError && visiblePosts.length > 0 && (
            <div className="min-w-0">
              <PostCarousel posts={visiblePosts} />
            </div>
          )}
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
          ) : visiblePosts.length > 0 ? (
            <div className="pt-7">
              <PostGrid posts={visiblePosts} />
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
