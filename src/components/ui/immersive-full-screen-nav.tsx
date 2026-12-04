"use client";

import { gsap } from "gsap";
import * as React from "react";
import type { RefObject } from "react";

import socialLinks from "../../data/socialLinks.json";
import "./immersive-full-screen-nav.css";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

const FALLBACK_IMAGE_DEFER_MS = 120;

const isVisible = (element?: HTMLElement | null) => {
  if (!element || element.hidden) return false;
  const style = window.getComputedStyle(element);
  return (
    style.visibility !== "hidden" &&
    style.visibility !== "collapse" &&
    element.getClientRects().length > 0
  );
};

const getFocusableElements = (container?: HTMLElement | null) => {
  if (!container) return [];
  return (
    Array.from(
      container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ) as HTMLElement[]
  ).filter(isVisible);
};

interface FocusTrapParams {
  active: boolean;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  onEscape?: () => void;
}

function useFocusTrap({
  active,
  containerRef,
  initialFocusRef,
  onEscape,
}: FocusTrapParams) {
  const onEscapeRef = React.useRef(onEscape);
  onEscapeRef.current = onEscape;

  React.useEffect(() => {
    if (!active) return;

    const container = containerRef.current;
    if (!container) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusFrame = window.requestAnimationFrame(() => {
      const target =
        initialFocusRef?.current ??
        getFocusableElements(container)[0] ??
        container;

      if (!(target instanceof HTMLElement)) return;
      if (target === container && !container.hasAttribute("tabindex")) {
        container.setAttribute("tabindex", "-1");
      }
      target.focus({ preventScroll: true });
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onEscapeRef.current?.();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = getFocusableElements(container);
      if (!focusable.length) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey) {
        if (
          document.activeElement === first ||
          !container.contains(document.activeElement)
        ) {
          event.preventDefault();
          last.focus();
        }
        return;
      }

      if (
        document.activeElement === last ||
        !container.contains(document.activeElement)
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown);

      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [active, containerRef, initialFocusRef]);
}

export interface NavigationMenuItem {
  name: string;
  href: string;
  sectionId?: string;
}

export interface ResponsiveNavbarProps {
  items: NavigationMenuItem[];
  compact?: boolean;
  images?: string[];
  brand?: string;
}

type SocialLink = (typeof socialLinks)[number];

const shuffle = <T,>(items: readonly T[]) => {
  const shuffled = [...items];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [
      shuffled[randomIndex],
      shuffled[index],
    ];
  }

  return shuffled;
};

function SocialLinkItem({
  link,
  className = "",
  tabIndex,
  onClick,
  refCallback,
}: {
  link: SocialLink;
  className?: string;
  tabIndex?: number;
  onClick?: () => void;
  refCallback?: (element: HTMLAnchorElement | null) => void;
}) {
  return (
    <a
      ref={refCallback}
      className={className}
      href={link.url}
      aria-label={link.name}
      target="_blank"
      rel="noreferrer"
      tabIndex={tabIndex}
      onClick={onClick}
    >
      <span
        className="immersive-nav__social-icon"
        dangerouslySetInnerHTML={{ __html: link.icon }}
        aria-hidden="true"
      />
    </a>
  );
}

export default function ImmersiveFullscreenNav({
  items,
  compact = false,
  images = [],
  brand = "SaxEventos",
}: ResponsiveNavbarProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [isClosing, setIsClosing] = React.useState(false);
  const [pathname, setPathname] = React.useState("");
  const [activeHref, setActiveHref] = React.useState("");
  const [isHidden, setIsHidden] = React.useState(false);
  const [isInPersonas, setIsInPersonas] = React.useState(false);
  const [menuImages, setMenuImages] = React.useState(() => images.slice(0, 4));
  const [areImagesReady, setAreImagesReady] = React.useState(false);

  const rootRef = React.useRef<HTMLElement>(null);
  const overlayRef = React.useRef<HTMLElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const firstLinkRef = React.useRef<HTMLAnchorElement>(null);
  const timelineRef = React.useRef<gsap.core.Animation | null>(null);
  const isOpenRef = React.useRef(false);
  const isClosingRef = React.useRef(false);
  const isAnimatingRef = React.useRef(false);
  const imagesReadyRef = React.useRef(false);
  const linkRefs = React.useRef<Array<HTMLAnchorElement | null>>([]);
  const imageRefs = React.useRef<Array<HTMLElement | null>>([]);
  const socialRefs = React.useRef<Array<HTMLAnchorElement | null>>([]);
  const inertedPageElements = React.useRef<
    Array<{ element: HTMLElement; inert: boolean }>
  >([]);
  const scrollLockRef = React.useRef<{
    scrollY: number;
    htmlOverflow: string;
    htmlOverscrollBehavior: string;
    htmlScrollBehavior: string;
    htmlScrollbarGutter: string;
    bodyOverflow: string;
    bodyPosition: string;
    bodyTop: string;
    bodyLeft: string;
    bodyRight: string;
    bodyWidth: string;
  } | null>(null);
  const menuId = React.useId().replaceAll(":", "");

  const randomizeMenuImages = React.useCallback(() => {
    setMenuImages(shuffle(images).slice(0, 4));
  }, [images]);

  // Keep the image slots in the layout from the first render, but defer
  // creating the image decoding work until the opening interaction has had a
  // frame and a short post-frame delay to render.
  React.useEffect(() => {
    if (!isOpen || imagesReadyRef.current) return;

    let idleId: number | undefined;
    let frameId: number | undefined;
    let timeoutId: number | undefined;
    let cancelled = false;
    const revealImages = () => {
      if (cancelled || !isOpenRef.current || isClosingRef.current) return;
      imagesReadyRef.current = true;
      setAreImagesReady(true);
    };
    const win = window as Window & {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number },
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (win.requestIdleCallback) {
      idleId = win.requestIdleCallback(revealImages, { timeout: 800 });
    } else {
      frameId = window.requestAnimationFrame(() => {
        timeoutId = window.setTimeout(
          revealImages,
          FALLBACK_IMAGE_DEFER_MS,
        );
      });
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined) win.cancelIdleCallback?.(idleId);
      if (frameId !== undefined) window.cancelAnimationFrame(frameId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [isOpen]);

  React.useEffect(() => {
    randomizeMenuImages();
  }, [randomizeMenuImages]);

  const visibleItems = React.useMemo(
    () => (compact ? items.filter((item) => !item.sectionId) : items),
    [compact, items],
  );

  const restorePageInert = React.useCallback(() => {
    inertedPageElements.current.forEach(({ element, inert }) => {
      element.inert = inert;
    });
    inertedPageElements.current = [];
  }, []);

  const setPageInert = React.useCallback(
    (shouldInert: boolean) => {
      if (!shouldInert) {
        restorePageInert();
        return;
      }

      if (inertedPageElements.current.length) return;

      const island = rootRef.current?.closest("astro-island");
      const host = island?.parentElement;
      if (!host) return;

      Array.from(host.children).forEach((child) => {
        if (child === island || !(child instanceof HTMLElement)) return;
        inertedPageElements.current.push({
          element: child,
          inert: child.inert,
        });
        child.inert = true;
      });
    },
    [restorePageInert],
  );

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const lockPageScroll = React.useCallback(() => {
    if (
      typeof window === "undefined" ||
      typeof document === "undefined" ||
      scrollLockRef.current
    ) {
      return;
    }

    const html = document.documentElement;
    const body = document.body;

    scrollLockRef.current = {
      scrollY: window.scrollY,
      htmlOverflow: html.style.overflow,
      htmlOverscrollBehavior: html.style.overscrollBehavior,
      htmlScrollBehavior: html.style.scrollBehavior,
      htmlScrollbarGutter: html.style.scrollbarGutter,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
    };

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    html.style.scrollBehavior = "auto";
    html.style.scrollbarGutter = "stable";

    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollLockRef.current.scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
  }, []);

  const unlockPageScroll = React.useCallback(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    const lock = scrollLockRef.current;
    if (!lock) return;

    const html = document.documentElement;
    const body = document.body;

    body.style.overflow = lock.bodyOverflow;
    body.style.position = lock.bodyPosition;
    body.style.top = lock.bodyTop;
    body.style.left = lock.bodyLeft;
    body.style.right = lock.bodyRight;
    body.style.width = lock.bodyWidth;

    html.style.overflow = lock.htmlOverflow;
    html.style.overscrollBehavior = lock.htmlOverscrollBehavior;
    html.style.scrollbarGutter = lock.htmlScrollbarGutter;
    html.style.scrollBehavior = "auto";

    window.scrollTo(0, lock.scrollY);
    html.style.scrollBehavior = lock.htmlScrollBehavior;
    scrollLockRef.current = null;
  }, []);

  const finishClose = () => {
    const overlay = overlayRef.current;

    unlockPageScroll();
    isAnimatingRef.current = false;
    isClosingRef.current = false;
    isOpenRef.current = false;
    setIsOpen(false);
    setIsClosing(false);
    randomizeMenuImages();

    if (overlay) {
      gsap.set(overlay, {
        autoAlpha: 0,
        "--reveal-scale": 0,
      });
    }
  };

  const closeMenu = () => {
    if (!isOpenRef.current || isClosingRef.current) return;

    const overlay = overlayRef.current;
    const panel = panelRef.current;
    if (!overlay || !panel) {
      finishClose();
      return;
    }

    const reducedMotion = prefersReducedMotion();

    timelineRef.current?.kill();
    isClosingRef.current = true;
    isAnimatingRef.current = true;
    setIsClosing(true);

    if (reducedMotion) {
      gsap.set(overlay, { autoAlpha: 0 });
      finishClose();
      return;
    }

    const timeline = gsap.timeline({
      onComplete: finishClose,
    });

    timelineRef.current = timeline;
    timeline
      .to(panel, {
        opacity: 0.65,
        scale: 0.94,
        duration: 0.28,
        ease: "power2.in",
      })
      .to(
        overlay,
        {
          "--reveal-scale": 0,
          duration: 0.7,
          ease: "power3.inOut",
        },
        "<",
      );
  };

  const openMenu = () => {
    if (isOpenRef.current || isAnimatingRef.current) return;

    const overlay = overlayRef.current;
    const panel = panelRef.current;
    if (!overlay || !panel) return;

    const reducedMotion = prefersReducedMotion();
    const linkElements = linkRefs.current.filter(
      (element): element is HTMLAnchorElement => Boolean(element),
    );
    const imageElements = imageRefs.current.filter(
      (element): element is HTMLElement => Boolean(element),
    );
    const socialElements = socialRefs.current.filter(
      (element): element is HTMLAnchorElement => Boolean(element),
    );

    timelineRef.current?.kill();
    isOpenRef.current = true;
    isClosingRef.current = false;
    isAnimatingRef.current = true;
    setIsHidden(false);
    lockPageScroll();
    setIsOpen(true);
    setIsClosing(false);

    gsap.set(overlay, {
      autoAlpha: 1,
      "--reveal-scale": 0,
    });
    gsap.set(panel, {
      opacity: 0,
      scale: 1,
    });

    if (reducedMotion) {
      gsap.set(overlay, { "--reveal-scale": 1 });
      gsap.set(panel, { opacity: 1 });
      gsap.set(linkElements, { y: 0, autoAlpha: 1 });
      gsap.set(imageElements, { y: 0, scale: 1, autoAlpha: 1 });
      gsap.set(socialElements, { y: 0, autoAlpha: 1 });
      gsap.set(overlay, { autoAlpha: 1 });
      isAnimatingRef.current = false;
      return;
    }

    gsap.set(linkElements, { y: 28, autoAlpha: 0 });
    gsap.set(imageElements, { y: 18, scale: 0.94, autoAlpha: 0 });
    gsap.set(socialElements, { y: 14, autoAlpha: 0 });

    const timeline = gsap.timeline({
      defaults: {
        ease: "power3.out",
      },
      onComplete: () => {
        isAnimatingRef.current = false;
      },
    });

    timelineRef.current = timeline;
    timeline.to(
      overlay,
      {
        "--reveal-scale": 1,
        duration: 0.95,
        ease: "power4.inOut",
      },
      0,
    );
    timeline.to(panel, { opacity: 1, duration: 0.35 }, 0.18);
    timeline.to(
      linkElements,
      {
        y: 0,
        autoAlpha: 1,
        duration: 0.62,
        stagger: 0.065,
      },
      0.28,
    );
    timeline.to(
      imageElements,
      {
        y: 0,
        scale: 1,
        autoAlpha: 1,
        duration: 0.68,
        stagger: 0.07,
      },
      0.42,
    );
    timeline.to(
      socialElements,
      {
        y: 0,
        autoAlpha: 1,
        duration: 0.42,
        stagger: 0.055,
      },
      0.54,
    );
  };

  const toggleMenu = () => {
    if (isOpenRef.current) {
      closeMenu();
    } else {
      openMenu();
    }
  };

  React.useEffect(() => {
    const syncPath = () => {
      setPathname(window.location.pathname);
      setActiveHref(
        window.location.hash
          ? `${window.location.pathname}${window.location.hash}`
          : "",
      );
    };

    let previousScrollY = window.scrollY;
    const handleScroll = () => {
      if (isOpenRef.current) return;

      const currentScrollY = window.scrollY;
      const scrollingDown = currentScrollY > previousScrollY;

      if (currentScrollY <= 12 || !scrollingDown) {
        setIsHidden(false);
      } else if (currentScrollY > 80) {
        setIsHidden(true);
      }

      previousScrollY = currentScrollY;
    };

    syncPath();
    window.addEventListener("hashchange", syncPath);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("hashchange", syncPath);
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  React.useEffect(() => {
    const personasSection = document.querySelector("#personas");
    if (!personasSection) return;

    const observer = new IntersectionObserver(
      ([entry]) => setIsInPersonas(entry.isIntersecting),
      { threshold: 0.1 },
    );

    observer.observe(personasSection);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const sectionItems = visibleItems.filter((item) => item.sectionId);
    const sections = sectionItems
      .map((item) => ({
        item,
        element: document.getElementById(item.sectionId as string),
      }))
      .filter(
        (
          section,
        ): section is {
          item: NavigationMenuItem & { sectionId: string };
          element: HTMLElement;
        } => Boolean(section.element),
      );

    if (!sections.length) return;

    let frame = 0;
    const syncActiveSection = () => {
      frame = 0;
      const marker = window.innerHeight * 0.45;
      const activeSection = sections
        .filter(({ element }) => {
          const rect = element.getBoundingClientRect();
          return rect.top <= marker && rect.bottom >= marker;
        })
        .at(-1);

      const nextHash =
        activeSection && activeSection.item.sectionId !== "inicio"
          ? `#${activeSection.item.sectionId}`
          : "";
      const nextActiveHref = activeSection
        ? `${window.location.pathname}#${activeSection.item.sectionId}`
        : "";

      if (window.location.hash !== nextHash) {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${nextHash}`,
        );
      }

      setActiveHref((current) =>
        current === nextActiveHref ? current : nextActiveHref,
      );
    };

    const requestSync = () => {
      if (!frame) frame = window.requestAnimationFrame(syncActiveSection);
    };

    syncActiveSection();
    window.addEventListener("scroll", requestSync, { passive: true });
    window.addEventListener("resize", requestSync, { passive: true });

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", requestSync);
      window.removeEventListener("resize", requestSync);
    };
  }, [visibleItems]);

  React.useEffect(() => {
    const overlay = overlayRef.current;
    if (overlay) overlay.inert = !isOpen || isClosing;

    setPageInert(isOpen && !isClosing);

    return () => {
      if (overlay) overlay.inert = true;
      restorePageInert();
    };
  }, [isClosing, isOpen, restorePageInert, setPageInert]);

  React.useEffect(() => {
    if (isOpen) {
      lockPageScroll();
    } else {
      unlockPageScroll();
    }
  }, [isOpen, lockPageScroll, unlockPageScroll]);

  React.useEffect(() => {
    return () => {
      timelineRef.current?.kill();
      restorePageInert();
      unlockPageScroll();
    };
  }, [restorePageInert, unlockPageScroll]);

  useFocusTrap({
    active: isOpen && !isClosing,
    containerRef: rootRef,
    initialFocusRef: firstLinkRef,
    onEscape: closeMenu,
  });

  const isCurrentItem = (item: NavigationMenuItem) => {
    if (item.sectionId) {
      return activeHref === `${pathname}#${item.sectionId}`;
    }
    if (item.href.includes("#")) return activeHref === item.href;
    return Boolean(pathname && !activeHref && item.href === pathname);
  };

  const closeAfterNavigation = (item: NavigationMenuItem) => {
    setActiveHref(
      item.sectionId
        ? `${window.location.pathname}#${item.sectionId}`
        : item.href.includes("#")
          ? item.href
          : "",
    );
    closeMenu();
  };

  return (
    <header
      ref={rootRef}
      className="site-header immersive-nav"
      data-hidden={isHidden || isInPersonas}
      data-open={isOpen}
      data-closing={isClosing}
    >
      <div className="immersive-nav__bar">
        <a className="immersive-nav__brand" href="/" onClick={closeMenu}>
          <span>{brand}</span>
          <small>Producciones</small>
        </a>

        {compact && (
          <div className="immersive-nav__quick">
            <a
              className="immersive-nav__quick-home"
              href="/"
              aria-current={pathname === "/" ? "page" : undefined}
              onClick={closeMenu}
            >
              Inicio
            </a>
            <ul className="immersive-nav__quick-socials" aria-label="Redes sociales">
              {socialLinks.map((link) => (
                <li key={link.name}>
                  <SocialLinkItem link={link} />
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          className="immersive-nav__toggle"
          type="button"
          aria-label={isOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={isOpen}
          aria-controls={menuId}
          onClick={toggleMenu}
        >
          <span aria-hidden="true" />
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
      </div>

      <nav
        ref={overlayRef}
        id={menuId}
        className="immersive-nav__overlay"
        aria-label="Navegación principal"
        aria-hidden={!isOpen || isClosing}
        data-open={isOpen}
        data-closing={isClosing}
        onClick={(event) => {
          if (
            event.target === event.currentTarget ||
            event.target === panelRef.current
          ) {
            closeMenu();
          }
        }}
      >
        <div ref={panelRef} className="immersive-nav__panel">
          <div className="immersive-nav__intro">
            <p>Música en vivo, fotografía y experiencias para celebrar.</p>
          </div>

          <div className="immersive-nav__body">
            <ul className="immersive-nav__links">
              {visibleItems.map((item, index) => (
                <li key={`${item.name}-${item.href}`}>
                  <a
                    ref={(element) => {
                      linkRefs.current[index] = element;
                      if (index === 0) firstLinkRef.current = element;
                    }}
                    className={`immersive-nav__link${
                      item.href === "/contacto"
                        ? " immersive-nav__link--contact"
                        : ""
                    }`}
                    href={item.href}
                    data-section={item.sectionId}
                    aria-label={item.name}
                    aria-current={
                      isCurrentItem(item)
                        ? item.sectionId && item.sectionId !== "inicio"
                          ? "location"
                          : "page"
                        : undefined
                    }
                    tabIndex={isOpen && !isClosing ? 0 : -1}
                    onClick={() => closeAfterNavigation(item)}
                  >
                    <span className="immersive-nav__link-label" aria-hidden="true">
                      {Array.from(item.name).map((character, characterIndex) => (
                        <span key={`${character}-${characterIndex}`}>
                          {character === " " ? "\u00a0" : character}
                        </span>
                      ))}
                    </span>
                    <span className="immersive-nav__link-arrow" aria-hidden="true">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>

             {menuImages.length > 0 && (
               <div className="immersive-nav__images" aria-hidden="true">
                  {menuImages.map((image, index) => (
                   <figure
                     key={`${image}-${index}`}
                    ref={(element) => {
                      imageRefs.current[index] = element;
                    }}
                  >
                     {areImagesReady && (
                       <img
                         src={image}
                         alt=""
                         loading="lazy"
                         decoding="async"
                         width="320"
                         height="480"
                       />
                     )}
                  </figure>
                ))}
              </div>
            )}
          </div>

          <div className="immersive-nav__footer">
            <p>Matrimonios · Celebraciones · Eventos corporativos</p>
            <ul className="immersive-nav__socials" aria-label="Redes sociales">
              {socialLinks.map((link, index) => (
                <li key={link.name}>
                  <SocialLinkItem
                    link={link}
                    tabIndex={isOpen && !isClosing ? 0 : -1}
                    refCallback={(element) => {
                      socialRefs.current[index] = element;
                    }}
                  />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </nav>

    </header>
  );
}

export { ImmersiveFullscreenNav as ResponsiveNavbar };
