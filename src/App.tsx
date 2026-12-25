import {
  createBrowserRouter,
  RouterProvider,
  Outlet,
  Navigate,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import { AuthProvider } from "./components/AuthProvider";
import Header from "./components/Header";
import Homepage from "./views/Homepage";
import ShopDisplay from "./views/ShopDisplay";
import ProductDetail from "./views/ProductDetail";
import ShopDashboard from "./views/ShopDashboard";
import UserProfile from "./views/UserProfile";
import AuthGateway from "./views/AuthGateway";
import Portal from "./views/Portal";
import Products from "./views/Products";
import Wishlist from "./views/Wishlist";
import Stores from "./views/Stores";
import About from "./views/About";
import Discovery from "./views/Discovery";
import Blog from "./views/Blog";
import OpenShop from "./views/OpenShop";
import Terms from "./views/Terms";
import Privacy from "./views/Privacy";
import LabIndex from "./lab/LabIndex";
import ShopPaletteStudies from "./lab/ShopPaletteStudies";
import DiscoverStudies from "./lab/DiscoverStudies";
import MapStudies from "./lab/MapStudies";
import SearchMotionStudies from "./lab/SearchMotionStudies";
import HeroWaveStudies from "./lab/HeroWaveStudies";
import CollectionStudies from "./lab/CollectionStudies";
import HomeMapStudies from "./lab/HomeMapStudies";
import TitleMotionStudies from "./lab/TitleMotionStudies";
import StoreSpeedStudies from "./lab/StoreSpeedStudies";
import ShopHeroStudies from "./lab/ShopHeroStudies";
import AboutRoadStudies from "./lab/AboutRoadStudies";
import LiquidLoadingStudies from "./lab/LiquidLoadingStudies";
import SeasonalSnowfall from "./components/SeasonalSnowfall";
import FixedChristmasLights from "./components/FixedChristmasLights";
import Footer from "./components/Footer";
import RevealFooterLayout from "./components/RevealFooter";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { recordButtonClick } from "./lib/dbService";
import { useTitleEntrance } from "./lib/useTitleEntrance";
import { trackPageView } from "./lib/analytics";
import { initClarityIfAllowed } from "./lib/clarity";
import InitialLoadingPage from "./components/InitialLoadingPage";

function AnalyticsPageTracker() {
  const location = useLocation();

  useEffect(() => {
    initClarityIfAllowed(location.pathname);
    trackPageView(location.pathname + location.search);
  }, [location.pathname, location.search]);

  return null;
}


function SmartScrollRestoration() {
  const location = useLocation();
  const navType = useNavigationType();

  /* Every entry's position is restored here, so the browser's own restoration
     is switched off (14/09). Left on, it ran the instant a popstate fired — on
     the page being left, still on screen — and scrolled a product page to the
     list's saved offset just before the Back transition photographed it, so
     the photograph set off from above the top of the screen. */
  useLayoutEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  }, []);

  const isAboutRoad =
    location.pathname === "/about" || location.pathname === "/lab/about-road";

  // Save scroll position on scroll
  useEffect(() => {
    if (isAboutRoad) {
      sessionStorage.removeItem(`scroll-${location.key}`);
      return;
    }
    let timeoutId: number;
    const handleScroll = () => {
      clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        sessionStorage.setItem(`scroll-${location.key}`, window.scrollY.toString());
      }, 50);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      clearTimeout(timeoutId);
    };
  }, [location.key, isAboutRoad]);

  /* Restore scroll position — and start a new page at its top, but only a new
     page (14/09). Reset on every location change, a switch that rewrites
     nothing but the query string threw the page back to its top: a catalogue
     filter or sort, a lab panel's switches. It also cut off the catalogue's
     own smooth scroll to its grid when paging (goToPage in Products). The
     reset keys on the pathname again, as ScrollToTop did before it. */
  const lastPathname = useRef(location.pathname);
  const isFirstMount = useRef(true);
  useLayoutEffect(() => {
    const samePage = lastPathname.current === location.pathname;
    const firstMount = isFirstMount.current;
    lastPathname.current = location.pathname;
    isFirstMount.current = false;

    if (isAboutRoad) {
      if (firstMount || !samePage) {
        window.scrollTo(0, 0);
      }
      return;
    }

    if (navType === "POP") {
      const saved = sessionStorage.getItem(`scroll-${location.key}`);
      if (saved) {
        const targetY = parseInt(saved, 10);
        
        const attemptScroll = () => {
          // Allow some pixel tolerance
          if (document.documentElement.scrollHeight >= targetY + window.innerHeight - 10) {
            window.scrollTo(0, targetY);
            return true;
          }
          window.scrollTo(0, targetY);
          return false;
        };
        
        if (!attemptScroll()) {
          const observer = new ResizeObserver(() => {
            if (attemptScroll()) {
              observer.disconnect();
            }
          });
          observer.observe(document.body);
          
          setTimeout(() => observer.disconnect(), 4000);
          return () => observer.disconnect();
        }
      }
    } else if (!samePage) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.key, navType]);

  return null;
}

function ButtonClickTracker() {
  const location = useLocation();

  useEffect(() => {
    const handleGlobalClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const button = target.closest("button");

      if (button) {
        // Extract direct text
        let text = button.innerText.trim();

        // If no direct text, try standard attributes
        if (!text) {
          text = button.getAttribute("aria-label") ||
                 button.getAttribute("title") ||
                 button.getAttribute("name") ||
                 "";
        }

        // If still no label, check if we have a structured ID
        if (!text && button.id) {
          text = button.id
            .replace(/^btn-/, "")
            .replace(/[-_]/g, " ")
            .replace(/\b\w/g, c => c.toUpperCase());
        }

        // If still no label, detect Lucide / SVG icons
        if (!text) {
          const svg = button.querySelector("svg");
          if (svg) {
            const classes = Array.from(svg.classList);
            const lucideClass = classes.find(cls => cls.startsWith("lucide-"));
            if (lucideClass) {
              const iconName = lucideClass.replace("lucide-", "").replace(/-/g, " ");
              text = `${iconName.charAt(0).toUpperCase() + iconName.slice(1)} Button`;
            } else {
              text = "Icon Button";
            }
          }
        }

        // If still no label, check for inner images
        if (!text) {
          const img = button.querySelector("img");
          if (img) {
            text = (img.getAttribute("alt") || "Image") + " Button";
          }
        }

        // Fallback context based naming (e.g. Action inside card)
        if (!text) {
          const parentCard = button.closest(".group, [id*='card'], .border-2, .border-4");
          const heading = parentCard?.querySelector("h1, h2, h3, h4, h5");
          if (heading && heading.textContent) {
            text = `Action on ${heading.textContent.trim()}`;
          }
        }

        // Ultimate fallback
        if (!text) {
          text = "unlabeled button";
        }

        const path = location.pathname;
        recordButtonClick(text, path);
      }
    };

    document.addEventListener("click", handleGlobalClick, true);
    return () => {
      document.removeEventListener("click", handleGlobalClick, true);
    };
  }, [location.pathname]);

  return null;
}

/**
 * The public site.
 *
 * The header is outside <Routes> because it is now one pill shared by every
 * page (26/08) — the homepage used to ship its own chrome and no longer does.
 *
 * The homepage renders its own reveal footer (the MO-4 treatment that is part
 * of the direction that was chosen), so the shared footer is suppressed there
 * and there only.
 */
function SiteShell() {
  const { pathname } = useLocation();
  const isHome = pathname === "/";

  /* The lab is a place to look at things, not part of the site: it carries no
     shared chrome, because half of what it is comparing sits at the top of a
     page and the nav pill would be in the way. It is not linked from the nav
     either — you get there by typing /lab. */
  const isLab = pathname === "/lab" || pathname.startsWith("/lab/");
  const isPortal = pathname === "/portal" || pathname.startsWith("/portal");
  const isAbout = pathname === "/about";
  const isWorkspace =
    isPortal ||
    pathname === "/shop-dashboard" ||
    pathname === "/auth-gateway" ||
    pathname === "/user-profile";

  /* Team 08/09: "mọi trang /products/[slug], /products, /stores, /discover đều
     phải có reveal footer giống với homepage."

     Decided here rather than in each page, so the four cannot drift apart and
     a fifth is one entry away. The homepage wraps itself, because its sheet is
     violet and it has chrome of its own to sit outside the sheet. */
  const REVEAL_FOOTER = [
    "/products",
    "/stores",
    "/about",
    "/discover",
    "/blog",
    "/open-shop",
    "/terms",
    "/privacy",
  ];
  const hasRevealFooter =
    !isLab &&
    !isPortal &&
    REVEAL_FOOTER.some((base) => pathname === base || pathname.startsWith(`${base}/`));

  /* Team 14/09, from /lab/titles: titles pop in word by word as they come
     into view — effect 03, "Bật từng từ", at 1× — "ở mọi trang trừ một sản
     phẩm và một shop". Those two open on a photograph with its name beside
     it, which should simply be there. Never in the lab, which plays its own. */
  const pageRef = useRef<HTMLDivElement>(null);
  const titlesArrive = !isLab && !isPortal && !/^\/(products|stores)\/[^/]+/.test(pathname);
  useTitleEntrance(pageRef, titlesArrive);

  return (
    <div className="min-h-screen bg-ink flex flex-col justify-between selection:bg-wave selection:text-ink font-sans text-ink">
      {!isLab && !isPortal && <Header />}
      {!isLab && !isPortal && <FixedChristmasLights />}
      {/* The nav is a floating pill, so it sits over the page rather than
          pushing it down. Every page therefore needs the pill's height cleared
          at the top — except the homepage, whose hero owns that space and puts
          the deck under the pill on purpose. */}
      <div ref={pageRef} className={`flex-grow ${isHome || isLab || isPortal || isAbout ? "" : "pt-24 md:pt-28"}`}>
        <PageBody reveal={hasRevealFooter}>
          <Outlet />
        </PageBody>
      </div>
      {!isHome && !isLab && !isPortal && !hasRevealFooter && <Footer />}
      {!isLab && !isWorkspace && <SeasonalSnowfall />}
    </div>
  );
}

/**
 * Wraps the routed page in the reveal footer, or does not.
 *
 * A component rather than a ternary around <Routes>, because duplicating the
 * route table to put a wrapper round one copy of it is how the two copies
 * start to differ.
 */
function PageBody({ reveal, children }: { reveal: boolean; children: ReactNode }) {
  const { pathname } = useLocation();
  if (!reveal) return <>{children}</>;
  const sheet =
    pathname.startsWith("/discover") || pathname === "/about" ? "bg-brand" : "bg-paper";
  return <RevealFooterLayout sheet={sheet}>{children}</RevealFooterLayout>;
}

/** Carries the :routeId across a rename so a deep link keeps its district. */
function RedirectRoute({ to }: { to: string }) {
  const { pathname, search } = useLocation();
  const tail = pathname.split("/").filter(Boolean).slice(1).join("/");
  return <Navigate to={`${to}${tail ? `/${tail}` : ""}${search}`} replace />;
}

/**
 * Everything under one splat route.
 *
 * The app matches its own paths with <Routes> inside SiteShell, and that does
 * not change — this is only about which kind of router is above it.
 *
 * Team 08/09 asked for the standing "view transitions are inert" finding to be
 * fixed. It was real and it was exact: <Link viewTransition> is only honoured
 * by a DATA router, and this mounted <BrowserRouter>, so all 32 uses of the
 * prop across src/ did nothing. Measured before the change — clicking a
 * product card started zero view transitions — and the only one that ever
 * fired was the whole-page slide on a filter chip, which is the "jerky zoom"
 * the team reported and which motion proposal 05 has since removed.
 *
 * createBrowserRouter puts a data router above the same tree, so a Link that
 * asks for a transition gets one, and the root cross-fade that index.css has
 * been carrying all along finally plays. ScrollToTop and ButtonClickTracker
 * move inside the route element because both read useLocation.
 */
function Root() {
  const [loaderPhase, setLoaderPhase] = useState<"loading" | "expanding" | "revealing" | "done">("loading");
  const [loaderProgress, setLoaderProgress] = useState(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      setLoaderProgress(100);
      setLoaderPhase("done");
      return;
    }

    const loadingDuration = 1500;
    const expandLeadDuration = 580;
    const revealDuration = 620;
    let frame = 0;

    const startedAt = performance.now();
    const updateProgress = (now: number) => {
      const t = Math.min(1, (now - startedAt) / loadingDuration);
      const eased = 1 - Math.pow(1 - t, 1.45);
      setLoaderProgress(eased * 100);
      if (t < 1) frame = window.requestAnimationFrame(updateProgress);
    };
    frame = window.requestAnimationFrame(updateProgress);

    const expandTimer = window.setTimeout(() => {
      setLoaderProgress(100);
      setLoaderPhase("expanding");
    }, loadingDuration);
    const revealTimer = window.setTimeout(() => {
      setLoaderPhase("revealing");
    }, loadingDuration + expandLeadDuration);
    const doneTimer = window.setTimeout(
      () => setLoaderPhase("done"),
      loadingDuration + expandLeadDuration + revealDuration
    );

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(expandTimer);
      window.clearTimeout(revealTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  return (
    <>
      <div
        className={loaderPhase === "loading" ? "invisible" : undefined}
        aria-hidden={loaderPhase === "loading"}
      >
        <SmartScrollRestoration />
        <ButtonClickTracker />
        <AnalyticsPageTracker />
        <SiteShell />
      </div>
      {loaderPhase !== "done" && (
        <InitialLoadingPage phase={loaderPhase} progress={loaderProgress} />
      )}
    </>
  );
}

/* A real route table, not a splat with <Routes> underneath it.

   The splat was tried first and does not work: a descendant <Routes> matches
   below the data router, so a Link's `viewTransition` never reaches the
   router that would honour it — measured at zero transitions either way.
   Declaring the routes here is what actually turns the prop on. */
const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { index: true, element: <Homepage /> },
      { path: "products", element: <Products /> },
      { path: "products/:productId", element: <ProductDetail /> },
      { path: "wishlist", element: <Wishlist /> },
      { path: "stores", element: <Stores /> },
      { path: "stores/:storeId", element: <ShopDisplay /> },
      { path: "about", element: <About /> },
      { path: "open-shop", element: <OpenShop /> },
      { path: "terms", element: <Terms /> },
      { path: "privacy", element: <Privacy /> },
      { path: "discover", element: <Discovery /> },
      { path: "discover/:routeId", element: <Discovery /> },
      { path: "blog", element: <Blog /> },
      { path: "journal", element: <Navigate to="/blog" replace /> },
      { path: "shop-dashboard", element: <ShopDashboard /> },
      { path: "user-profile", element: <UserProfile /> },
      { path: "auth-gateway", element: <AuthGateway /> },
      { path: "portal", element: <Portal /> },
      { path: "portal/*", element: <Portal /> },

      /* Exploration. Not linked from the nav — you get there by typing /lab. */
      { path: "lab", element: <LabIndex /> },
      { path: "lab/shop-colour", element: <ShopPaletteStudies /> },
      { path: "lab/discover", element: <DiscoverStudies /> },
      { path: "lab/map", element: <MapStudies /> },
      { path: "lab/search", element: <SearchMotionStudies /> },
      { path: "lab/hero-wave", element: <HeroWaveStudies /> },
      { path: "lab/collections", element: <CollectionStudies /> },
      { path: "lab/home-map", element: <HomeMapStudies /> },
      {
        path: "lab/titles",
        element: <TitleMotionStudies />,
        /* The real views, so every title plays where it actually sits. */
        children: [
          { index: true, element: <Homepage /> },
          { path: "products", element: <Products /> },
          { path: "products/:productId", element: <ProductDetail /> },
          { path: "stores", element: <Stores /> },
          { path: "stores/:storeId", element: <ShopDisplay /> },
          { path: "discover", element: <Discovery /> },
        ],
      },
      { path: "lab/store-speed", element: <StoreSpeedStudies /> },
      { path: "lab/shop-hero", element: <ShopHeroStudies /> },
      { path: "lab/about-road", element: <AboutRoadStudies /> },
      { path: "lab/loading-liquid", element: <LiquidLoadingStudies /> },

      /* Renamed 26/08. Kept as redirects so anything already shared or
         bookmarked still lands, rather than bouncing to the homepage. */
      { path: "kham-pha", element: <Navigate to="/discover" replace /> },
      { path: "kham-pha/:routeId", element: <RedirectRoute to="/discover" /> },
      { path: "tui-minh", element: <Navigate to="/about" replace /> },
      { path: "dieu-khoan", element: <Navigate to="/terms" replace /> },
      { path: "privacy-policy", element: <Navigate to="/privacy" replace /> },
      { path: "chinh-sach-bao-mat", element: <Navigate to="/privacy" replace /> },

      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
