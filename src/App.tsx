import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sun,
  Moon,
  Terminal as TerminalIcon,
  Copy,
  Check,
  ExternalLink,
  X,
  Cpu,
  GraduationCap,
  MapPin,
  Sparkles,
  ArrowDown,
  ArrowUpRight,
} from 'lucide-react';
import {
  CORE_DUMP_ENTRIES,
  CoreDumpEntry,
  LAB_PROJECTS,
  LabProject,
  PROFILE,
  SKILL_GROUPS,
} from './data/portfolioData';
import { CustomCursor } from './components/CustomCursor';
import { FluidKineticText } from './components/FluidKineticText';
import { ZoopText } from './components/ZoopText';
import { Unified3DStage } from './components/Unified3DStage';
import { TerminalDrawer } from './components/TerminalDrawer';
import { soundEngine } from './utils/soundEngine';

const GRAND_EASE = [0.16, 1, 0.3, 1] as const;

class StageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    console.error('3D Stage fallback engaged:', error);
  }
  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

const NAV_ITEMS = [
  { id: 'home', label: '01 Portrait' },
  { id: 'cyber-land', label: '02 Cyber Land' },
  { id: 'focus', label: '03 Focus' },
  { id: 'labs', label: '04 Labs' },
  { id: 'arsenal', label: '05 Arsenal' },
  { id: 'coredump', label: '06 Core Dump' },
  { id: 'contact', label: '07 Contact' },
];

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('ep_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  const [istTime, setIstTime] = useState('--:--');
  const [utcTime, setUtcTime] = useState('--:--');
  const [activeNav, setActiveNav] = useState('home');
  const [scrolledHeader, setScrolledHeader] = useState(false);
  const [heroScrollRatio, setHeroScrollRatio] = useState(0);
  const [transitionVeil, setTransitionVeil] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeLab, setActiveLab] = useState<LabProject | null>(null);
  const [activeDump, setActiveDump] = useState<CoreDumpEntry | null>(null);
  const [hoveredTool, setHoveredTool] = useState<{ name: string; role: string } | null>(null);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [jazzOn, setJazzOn] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [hotspotToast, setHotspotToast] = useState<string | null>(null);
  const [splineLabOpen, setSplineLabOpen] = useState(false);
  const jazzWantedRef = React.useRef(true);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('ep_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Lo-Fi Jazz ON by default with seamless first-gesture unlock
  useEffect(() => {
    soundEngine.startJazz();
    const unlock = () => {
      if (jazzWantedRef.current) {
        soundEngine.resumeIfUnlocked();
        if (!soundEngine.isJazzEnabled()) {
          soundEngine.startJazz();
        }
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('wheel', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('wheel', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('wheel', unlock);
    };
  }, []);

  // Live Coimbatore IST & UTC clock
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setIstTime(
        now.toLocaleTimeString('en-GB', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      );
      setUtcTime(
        now.toLocaleTimeString('en-GB', {
          timeZone: 'UTC',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      );
    };
    updateClock();
    const timer = window.setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, []);

  // Scroll parallax, floating pill header state & smooth editorial chapter tracking
  useEffect(() => {
    const ids = NAV_ITEMS.map((item) => item.id);
    let lastChapter = 'home';

    const onScroll = () => {
      const y = window.scrollY;
      const vh = window.innerHeight || 900;

      setScrolledHeader(y > 40);
      setHeroScrollRatio(Math.min(1, Math.max(0, y / (vh * 0.75))));

      const probe = y + vh * 0.35;
      let current = 'home';
      for (let i = ids.length - 1; i >= 0; i--) {
        const el = document.getElementById(ids[i]);
        if (el && el.offsetTop <= probe) {
          current = ids[i];
          break;
        }
      }

      if (current !== lastChapter) {
        lastChapter = current;
        setActiveNav(current);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleToggleTheme = (next?: 'light' | 'dark') => {
    soundEngine.playClick();
    setTheme((prev) => next ?? (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleToggleJazz = () => {
    const next = soundEngine.toggleJazz();
    jazzWantedRef.current = next;
    setJazzOn(next);
  };

  const handleToggleSfx = () => {
    const next = !sfxOn;
    soundEngine.setSfxEnabled(next);
    setSfxOn(next);
  };

  const handleCopyEmail = async () => {
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      window.location.href = `mailto:${PROFILE.email}`;
    }
  };

  const handleHotspotInspect = (label: string) => {
    setHotspotToast(label);
    setTimeout(() => setHotspotToast(null), 3200);
  };

  const scrollToChapter = (id: string) => {
    soundEngine.playClick();
    if (id !== activeNav) {
      setTransitionVeil(true);
      setTimeout(() => setTransitionVeil(false), 520);
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const filteredLabs =
    selectedCategory === 'All'
      ? LAB_PROJECTS
      : LAB_PROJECTS.filter((p) => p.category === selectedCategory);

  return (
    <div className="editorial-shell">
      <CustomCursor />

      {/* Ambient radial gold glow + subtle SVG noise grain */}
      <div className="ambient-gold-glow" aria-hidden="true" />

      {/* 6-Chapter 3D Stage */}
      <StageErrorBoundary>
        <Unified3DStage theme={theme} onInspectHotspot={handleHotspotInspect} />
      </StageErrorBoundary>

      {/* Luxury Editorial Chapter Transition Veil */}
      <AnimatePresence>
        {transitionVeil && (
          <motion.div
            className="editorial-transition-veil"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: GRAND_EASE }}
            aria-hidden="true"
          >
            <div className="veil-rule" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Pill Header (Luxury Editorial Spec) */}
      <header className="pill-header-wrap">
        <div className={`floating-pill-header ${scrolledHeader ? 'is-scrolled' : ''}`}>
          <button
            type="button"
            className="brand-monogram hoverable"
            onClick={() => scrollToChapter('home')}
            onMouseEnter={() => soundEngine.playHover()}
          >
            EPG<span className="gold-dot">.</span>
          </button>

          <nav className="pill-nav-links" aria-label="Chapter Navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeNav === item.id;
              return (
                <div key={item.id} className="pill-nav-slot">
                  <ZoopText
                    active={isActive}
                    onClick={() => scrollToChapter(item.id)}
                    className="pill-zoop-item"
                  >
                    {item.label}
                  </ZoopText>
                  {isActive && (
                    <motion.span
                      layoutId="activeNavUnderline"
                      className="nav-gold-underline"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    />
                  )}
                </div>
              );
            })}
          </nav>

          <div className="pill-header-right">
            <span className="pill-clock" title="Coimbatore IST to UTC">
              CBE {istTime} · UTC {utcTime}
            </span>
            <button
              type="button"
              className="theme-pill-btn hoverable"
              onClick={() => handleToggleTheme()}
              onMouseEnter={() => soundEngine.playHover()}
              aria-label="Toggle Light Cream and Dark Obsidian Theme"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === 'dark' ? 'PAPER' : 'OBSIDIAN'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Minimal Right-Edge Vertical Chapter Progress Rail */}
      <aside className="chapter-rail" aria-label="Chapter Progress">
        {NAV_ITEMS.map((item, idx) => {
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`rail-pip hoverable ${isActive ? 'is-active' : ''}`}
              onClick={() => {
                soundEngine.playClick();
                scrollToChapter(item.id);
              }}
              onMouseEnter={() => soundEngine.playHover()}
              title={item.label}
            >
              <span className="rail-index">{String(idx + 1).padStart(2, '0')}</span>
              <span className="rail-bar" />
            </button>
          );
        })}
      </aside>

      {/* 3D Scene Hotspot Toast */}
      <AnimatePresence>
        {hotspotToast && (
          <motion.div
            className="hotspot-toast"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
          >
            <Sparkles size={14} />
            <span>3D Inspect — {hotspotToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === SPACIOUS 7-CHAPTER EDITORIAL EXPERIENCE === */}
      <main className="editorial-main">
        {/* CHAPTER 1: ARCHITECTURAL 3D PORTRAIT OPENING (Steady 3D Portrait + Fluid Kinetic Type) */}
        <section id="home" className="chapter chapter-hero">
          <motion.div
            className="hero-editorial-block glass-card"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: GRAND_EASE }}
            style={{
              opacity: 1 - heroScrollRatio * 1.15,
              transform: `translateY(${heroScrollRatio * 55}px) scale(${1 - heroScrollRatio * 0.08})`,
            }}
          >
            <div className="hero-status-bar">
              <span className="status-beacon" aria-hidden="true" />
              <span className="editorial-kicker">
                CHAPTER 01 / 07 · OPEN TO INTERNSHIPS &amp; SOC ROLES
              </span>
            </div>

            <h1 className="display-serif hero-fluid-heading">
              <FluidKineticText text="Ebenezer" as="span" radius={140} strength={1.1} enableSound />
              <br />
              <FluidKineticText
                text="Paul G."
                as="span"
                className="gold-italic"
                radius={140}
                strength={1.15}
                enableSound
              />
            </h1>

            <p className="editorial-lead">
              Cybersecurity student at <strong>Karunya Institute of Technology and Sciences</strong>{' '}
              &amp; aspiring <strong>Security Analyst</strong>. Sweep across headings for fluid
              kinetic motion, cast warm amber light over the portrait, and scroll into{' '}
              <em>Cyber Land</em>.
            </p>

            <div className="hero-telemetry-pills">
              <span className="telemetry-chip">SOC &amp; Threat Triage</span>
              <span className="telemetry-chip">Kali Hyprland · Dual-Boot</span>
              <span className="telemetry-chip">Singanallur · IST</span>
            </div>

            <div className="hero-actions-row">
              <button
                type="button"
                className="editorial-btn-primary hoverable"
                onClick={() => scrollToChapter('cyber-land')}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span>Enter Cyber Land</span>
                <ArrowDown size={15} className="bounce-subtle" />
              </button>
              <button
                type="button"
                className="editorial-btn-ghost hoverable"
                onClick={() => {
                  soundEngine.playClick();
                  handleToggleJazz();
                }}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span>{jazzOn ? 'Jazz: Playing' : 'Play Lo-Fi Jazz'}</span>
              </button>
            </div>

            <button
              type="button"
              className="hero-scroll-horizon hoverable"
              onClick={() => scrollToChapter('cyber-land')}
              onMouseEnter={() => soundEngine.playHover()}
            >
              <span className="horizon-line" />
              <span className="horizon-label">SCROLL TO DESCEND · 01 / 07</span>
            </button>
          </motion.div>
        </section>

        {/* Subtle Luxury Editorial Marquee Transition Band */}
        <div className="editorial-marquee-strip" aria-hidden="true">
          <div className="editorial-marquee-track">
            {[0, 1].map((dup) => (
              <div key={dup} className="editorial-marquee-seq">
                <span>SOC ALERT TRIAGE</span>
                <span className="m-dot">◆</span>
                <span>PCAP &amp; DNS FORENSICS</span>
                <span className="m-dot">◆</span>
                <span>KALI LINUX HYPRLAND</span>
                <span className="m-dot">◆</span>
                <span>WAZUH &amp; SURICATA</span>
                <span className="m-dot">◆</span>
                <span>OWASP APPSEC</span>
                <span className="m-dot">◆</span>
                <span>DUAL-BOOT TELEMETRY</span>
                <span className="m-dot">◆</span>
              </div>
            ))}
          </div>
        </div>

        {/* CHAPTER 2: CYBER LAND (Page 2 ends cleanly with Cyber Land + SOC Desk Island!) */}
        <section id="cyber-land" className="chapter">
          <motion.div
            className="chapter-panel glass-card"
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.78, ease: GRAND_EASE }}
          >
            <span className="editorial-kicker">02 // CYBER LAND · WORKSTATION</span>
            <h2 className="editorial-h2">
              <FluidKineticText text="Command Desk &" as="span" radius={110} strength={0.95} />{' '}
              <FluidKineticText
                text="Daily Ops"
                as="span"
                className="gold-italic"
                radius={110}
                strength={0.95}
              />
            </h2>
            <p className="editorial-body">
              Studying Cybersecurity at{' '}
              <strong>{PROFILE.education.institution}</strong> from{' '}
              <strong>
                {PROFILE.location.neighborhood}, {PROFILE.location.city}
              </strong>
              . I operate a dual-boot workstation pairing{' '}
              <strong>{PROFILE.osSetup.primary}</strong> for packet &amp; recon workflows
              with <strong>{PROFILE.osSetup.secondary}</strong> for endpoint and event
              telemetry.
            </p>

            <div className="editorial-spec-grid">
              <div>
                <span className="micro-label">AVAILABILITY</span>
                <p className="spec-val status-ok">Open to Internships &amp; SOC Roles</p>
              </div>
              <div>
                <span className="micro-label">TIMEZONE</span>
                <p className="spec-val">IST (Delhi UTC+5:30)</p>
              </div>
              <div>
                <span className="micro-label">CERTIFICATIONS</span>
                <p className="spec-val">Hands-On Lab Practitioner</p>
              </div>
              <div>
                <span className="micro-label">ENVIRONMENT</span>
                <p className="spec-val">Kali Hyprland · Windows</p>
              </div>
            </div>

            <div className="hero-actions-row">
              <button
                type="button"
                className="editorial-btn-primary hoverable"
                onClick={() => {
                  const next = !terminalOpen;
                  soundEngine.playDrawerToggle(next);
                  setTerminalOpen(next);
                }}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <TerminalIcon size={15} />
                <span>Open Interactive Shell</span>
              </button>
              <button
                type="button"
                className="editorial-btn-ghost hoverable"
                onClick={() => scrollToChapter('focus')}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span>Next: Focus Areas</span>
                <ArrowDown size={14} />
              </button>
            </div>
          </motion.div>
        </section>

        {/* CHAPTER 3: SECURITY DOMAINS (Paired with GLSL Morphing Core & Defense Lattice) */}
        <section id="focus" className="chapter">
          <motion.div
            className="chapter-panel glass-card"
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.78, ease: GRAND_EASE }}
          >
            <span className="editorial-kicker">03 // TARGET SECURITY DOMAINS</span>
            <h2 className="editorial-h2">
              <FluidKineticText text="Five Disciplines of" as="span" radius={110} strength={0.95} />{' '}
              <FluidKineticText
                text="Defense"
                as="span"
                className="gold-italic"
                radius={110}
                strength={0.95}
              />
            </h2>
            <p className="editorial-body">
              Building well-rounded analytical instincts across detection, packet craft,
              offensive testing, and application hardening.
            </p>

            <ol className="editorial-hairline-list">
              {PROFILE.focusAreas.map((area) => (
                <li
                  key={area.code}
                  className="hairline-row hoverable"
                  onMouseEnter={() => soundEngine.playHover()}
                >
                  <span className="row-index">{area.code}</span>
                  <div>
                    <h3>
                      <FluidKineticText text={area.title} as="span" radius={95} strength={0.75} />
                    </h3>
                    <p>{area.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </motion.div>
        </section>

        {/* CHAPTER 4: SELECTED LABS (Paired with Floating Monolith Vault & Fiber Arcs) */}
        <section id="labs" className="chapter">
          <motion.div
            className="chapter-panel glass-card"
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.78, ease: GRAND_EASE }}
          >
            <span className="editorial-kicker">04 // APPLIED LABS &amp; CASE STUDIES</span>
            <h2 className="editorial-h2">
              <FluidKineticText text="Hands-On" as="span" radius={110} strength={0.95} />{' '}
              <FluidKineticText
                text="Practice"
                as="span"
                className="gold-italic"
                radius={110}
                strength={0.95}
              />
            </h2>

            <div className="editorial-filter-row">
              {[
                'All',
                'SOC / Blue Team',
                'Network & DFIR',
                'AppSec / Offensive',
                'System Hardening',
              ].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`editorial-chip hoverable ${
                    selectedCategory === cat ? 'is-selected' : ''
                  }`}
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedCategory(cat);
                  }}
                  onMouseEnter={() => soundEngine.playHover()}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="editorial-labs-list">
              {filteredLabs.map((lab) => (
                <article
                  key={lab.id}
                  className="editorial-lab-row hoverable"
                  onMouseEnter={() => soundEngine.playHover()}
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveLab(lab);
                  }}
                >
                  <div className="lab-row-head">
                    <span className="micro-label">{lab.category}</span>
                    <ArrowUpRight size={15} className="row-arrow" />
                  </div>
                  <h3>
                    <FluidKineticText text={lab.title} as="span" radius={95} strength={0.75} />
                  </h3>
                  <p>{lab.summary}</p>
                </article>
              ))}
            </div>
          </motion.div>
        </section>

        {/* CHAPTER 5: SECURITY ARSENAL (Paired with Fresnel Torus-Knot Matrix) */}
        <section id="arsenal" className="chapter">
          <motion.div
            className="chapter-panel glass-card"
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.78, ease: GRAND_EASE }}
          >
            <span className="editorial-kicker">05 // SECURITY ARSENAL</span>
            <h2 className="editorial-h2">
              <FluidKineticText text="Tooling &" as="span" radius={110} strength={0.95} />{' '}
              <FluidKineticText
                text="Languages"
                as="span"
                className="gold-italic"
                radius={110}
                strength={0.95}
              />
            </h2>
            <p className="editorial-body arsenal-hover-caption">
              {hoveredTool
                ? `${hoveredTool.name} — ${hoveredTool.role}`
                : 'Hover any tool to inspect how it fits into my triage, recon, or forensics workflow.'}
            </p>

            <div className="editorial-arsenal-grid">
              {SKILL_GROUPS.map((group) => (
                <div key={group.category} className="arsenal-group-block">
                  <span className="micro-label">{group.category}</span>
                  <div className="arsenal-tags-wrap">
                    {group.items.map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        className="tool-pill hoverable"
                        onMouseEnter={() => {
                          soundEngine.playHover();
                          setHoveredTool(item);
                        }}
                        onMouseLeave={() => setHoveredTool(null)}
                        onClick={() => {
                          soundEngine.playClick();
                          setHoveredTool(item);
                        }}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="arsenal-spline-bar">
              <button
                type="button"
                className="editorial-btn-ghost hoverable"
                onClick={() => {
                  soundEngine.playClick();
                  setSplineLabOpen(true);
                }}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <Sparkles size={14} />
                <span>Interactive 3D Glass Lab (Spline)</span>
              </button>
            </div>
          </motion.div>
        </section>

        {/* CHAPTER 6: CORE DUMP (Paired with Holographic Memory Slices + Laser Scan) */}
        <section id="coredump" className="chapter">
          <motion.div
            className="chapter-panel glass-card"
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.78, ease: GRAND_EASE }}
          >
            <span className="editorial-kicker">06 // CORE DUMP · FIELD NOTES</span>
            <h2 className="editorial-h2">
              <FluidKineticText text="Playbooks &" as="span" radius={110} strength={0.95} />{' '}
              <FluidKineticText
                text="Observations"
                as="span"
                className="gold-italic"
                radius={110}
                strength={0.95}
              />
            </h2>

            <div className="editorial-labs-list">
              {CORE_DUMP_ENTRIES.map((entry) => (
                <article
                  key={entry.id}
                  className="editorial-lab-row hoverable"
                  onMouseEnter={() => soundEngine.playHover()}
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveDump(entry);
                  }}
                >
                  <div className="lab-row-head">
                    <span className="micro-label">{entry.code}</span>
                    <span className="micro-label">{entry.readTime}</span>
                  </div>
                  <h3>
                    <FluidKineticText text={entry.title} as="span" radius={95} strength={0.75} />
                  </h3>
                  <p>{entry.excerpt}</p>
                </article>
              ))}
            </div>
          </motion.div>
        </section>

        {/* CHAPTER 7: CONTACT & EDITORIAL CLOSING */}
        <section id="contact" className="chapter chapter-contact">
          <motion.div
            className="chapter-panel glass-card"
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.78, ease: GRAND_EASE }}
          >
            <span className="editorial-kicker">07 // ESTABLISH CONTACT</span>
            <h2 className="editorial-h2">
              <FluidKineticText text="Available for" as="span" radius={110} strength={0.95} />{' '}
              <FluidKineticText
                text="Security Internships"
                as="span"
                className="gold-italic"
                radius={110}
                strength={0.95}
              />
            </h2>
            <p className="editorial-body">
              Based in{' '}
              <strong>
                {PROFILE.location.neighborhood}, {PROFILE.location.city}
              </strong>{' '}
              ({PROFILE.location.tzLabel}). Always open to SOC Analyst, Blue Team,
              Network Security, and AppSec conversations.
            </p>

            <div className="hero-actions-row">
              <button
                type="button"
                className="editorial-btn-primary hoverable"
                onClick={handleCopyEmail}
                onMouseEnter={() => soundEngine.playHover()}
              >
                {copiedEmail ? <Check size={15} /> : <Copy size={15} />}
                <span>{copiedEmail ? 'Email Copied' : PROFILE.email}</span>
              </button>

              <a
                href={PROFILE.github}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-btn-ghost hoverable"
                onClick={() => soundEngine.playClick()}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span>GitHub</span>
                <ExternalLink size={14} />
              </a>

              <a
                href={PROFILE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-btn-ghost hoverable"
                onClick={() => soundEngine.playClick()}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span>LinkedIn</span>
                <ExternalLink size={14} />
              </a>
            </div>

            <div className="contact-meta-foot">
              <span>
                <MapPin size={13} /> {PROFILE.location.neighborhood}, {PROFILE.location.city}
              </span>
              <span>
                <GraduationCap size={13} /> {PROFILE.education.institution}
              </span>
              <span>
                <Cpu size={13} /> {PROFILE.osSetup.primary}
              </span>
            </div>
          </motion.div>
        </section>
      </main>

      {/* Lab Case Study Modal */}
      <AnimatePresence>
        {activeLab && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveLab(null)}
          >
            <motion.div
              className="modal-panel glass-card"
              initial={{ scale: 0.95, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 16 }}
              transition={{ duration: 0.4, ease: GRAND_EASE }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="modal-close hoverable"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveLab(null);
                }}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
              <span className="editorial-kicker">
                {activeLab.category} · {activeLab.year}
              </span>
              <h3 className="modal-serif-title">{activeLab.title}</h3>
              <p className="modal-summary">{activeLab.summary}</p>
              <h4>Key Takeaways</h4>
              <ul className="modal-list">
                {activeLab.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
              <div className="arsenal-tags-wrap">
                {activeLab.stack.map((tech) => (
                  <span key={tech} className="tool-pill">
                    {tech}
                  </span>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Core Dump Reader Modal */}
      <AnimatePresence>
        {activeDump && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveDump(null)}
          >
            <motion.div
              className="modal-panel glass-card"
              initial={{ scale: 0.95, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 16 }}
              transition={{ duration: 0.4, ease: GRAND_EASE }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="modal-close hoverable"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveDump(null);
                }}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
              <span className="editorial-kicker">
                {activeDump.code} · {activeDump.readTime}
              </span>
              <h3 className="modal-serif-title">{activeDump.title}</h3>
              <div className="modal-prose">
                {activeDump.content.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
              <h4>Analyst Commands</h4>
              <div className="modal-code-box">
                {activeDump.commands.map((c, i) => (
                  <code key={i}>$ {c}</code>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Spline 3D Glass Lab Modal (CC BY 4.0 Attribution) */}
      <AnimatePresence>
        {splineLabOpen && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSplineLabOpen(false)}
          >
            <motion.div
              className="modal-panel spline-lab-panel glass-card"
              initial={{ scale: 0.95, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 16 }}
              transition={{ duration: 0.4, ease: GRAND_EASE }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="modal-close hoverable"
                onClick={() => {
                  soundEngine.playClick();
                  setSplineLabOpen(false);
                }}
                aria-label="Close 3D Glass Lab"
              >
                <X size={18} />
              </button>
              <span className="editorial-kicker">
                SPLINE INTERACTIVE SANDBOX · CC BY 4.0
              </span>
              <h3 className="modal-serif-title">Distorting Typography — Glass Refraction</h3>
              <p className="modal-summary">
                Move your cursor across the glass spheres to inspect real-time refraction.
                Scene by{' '}
                <a
                  href="https://community.spline.design/file/9f5b8706-bf32-440d-b35e-e6b7db9090e0"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="spline-credit-link"
                >
                  @sanny.verkissen
                </a>{' '}
                (Made with Spline · CC BY 4.0).
              </p>
              <div className="spline-iframe-wrap">
                <iframe
                  title="Distorting Typography — Spline 3D Scene"
                  src="https://my.spline.design/distortingtypography-8bpAqehO7aG73QI9bQvH37po/"
                  loading="lazy"
                  allowFullScreen
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <TerminalDrawer
        theme={theme}
        onToggleTheme={handleToggleTheme}
        jazzOn={jazzOn}
        onToggleJazz={handleToggleJazz}
        sfxOn={sfxOn}
        onToggleSfx={handleToggleSfx}
        isOpen={terminalOpen}
        setIsOpen={setTerminalOpen}
      />
    </div>
  );
}

export default App;
