import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sun,
  Moon,
  ShieldCheck,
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
} from 'lucide-react';
import {
  CORE_DUMP_ENTRIES,
  CoreDumpEntry,
  LAB_PROJECTS,
  LabProject,
  PROFILE,
  SKILL_GROUPS,
} from './data/portfolioData';
import { ZoopText } from './components/ZoopText';
import { CustomCursor } from './components/CustomCursor';
import { Unified3DStage } from './components/Unified3DStage';
import { TerminalDrawer } from './components/TerminalDrawer';
import { soundEngine } from './utils/soundEngine';

const DAY_COLORS = [
  '255, 46, 157', // Sun
  '0, 87, 255',   // Mon
  '0, 229, 255',  // Tue
  '255, 90, 0',   // Wed
  '163, 255, 46', // Thu
  '176, 38, 255', // Fri
  '255, 36, 66',  // Sat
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

  const [accentRgb] = useState<string>(() => DAY_COLORS[new Date().getDay()]);
  const [istTime, setIstTime] = useState('--:--');
  const [utcTime, setUtcTime] = useState('--:--');
  const [activeNav, setActiveNav] = useState('home');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeLab, setActiveLab] = useState<LabProject | null>(null);
  const [activeDump, setActiveDump] = useState<CoreDumpEntry | null>(null);
  const [hoveredTool, setHoveredTool] = useState<{ name: string; role: string } | null>(null);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [jazzOn, setJazzOn] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [hotspotToast, setHotspotToast] = useState<string | null>(null);
  const [portalFlash, setPortalFlash] = useState(false);
  const jazzWantedRef = React.useRef(true);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.setProperty('--accent', accentRgb);
    try {
      localStorage.setItem('ep_theme', theme);
    } catch {
      // ignore
    }
  }, [theme, accentRgb]);

  // Turn Lo-Fi Jazz on by default (with automatic unlock on first user interaction if browser blocks autoplay)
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

  // Live Singanallur / Coimbatore (IST) & SOC (UTC) telemetry clock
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

  // Active nav section tracking + portal transition pulse between Hero and Cyber Land
  useEffect(() => {
    const sections = ['home', 'cyber-land', 'about', 'work', 'arsenal', 'coredump', 'contact'];
    let lastInPortal = false;
    const onScroll = () => {
      const scrollY = window.scrollY;
      const inPortal = scrollY > window.innerHeight * 0.35 && scrollY < window.innerHeight * 0.92;
      if (inPortal !== lastInPortal) {
        lastInPortal = inPortal;
        setPortalFlash(inPortal);
      }

      const scrollPos = scrollY + 180;
      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i]);
        if (el && el.offsetTop <= scrollPos) {
          setActiveNav(sections[i]);
          break;
        }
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

  const scrollToSection = (id: string) => {
    if (id === 'cyber-land') {
      setPortalFlash(true);
      setTimeout(() => setPortalFlash(false), 650);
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
    <div className="app-shell">
      <CustomCursor />

      {/* Unified GSAP Scroll-Driven 3D Stage: 3D Portrait (on load) -> Cyber Land SOC Island (on scroll) */}
      <Unified3DStage
        theme={theme}
        accentRgb={accentRgb}
        onInspectHotspot={handleHotspotInspect}
      />

      {/* Cinematic Portal Transition Overlay between Portrait & Cyber Land */}
      <AnimatePresence>
        {portalFlash && (
          <motion.div
            className="portal-transition-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.32 }}
            aria-hidden="true"
          >
            <div className="portal-scan-ring" />
            <span className="portal-label">ENTERING CYBER LAND // SOC COMMAND</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pierre.io-inspired Top Telemetry Navbar */}
      <header className="top-nav">
        <nav className="nav-links" aria-label="Primary Navigation">
          <ZoopText
            active={activeNav === 'home'}
            onClick={() => scrollToSection('home')}
          >
            Home
          </ZoopText>
          <ZoopText
            active={activeNav === 'cyber-land'}
            onClick={() => scrollToSection('cyber-land')}
          >
            Cyber Land
          </ZoopText>
          <ZoopText
            active={activeNav === 'about'}
            onClick={() => scrollToSection('about')}
          >
            Profile
          </ZoopText>
          <ZoopText
            active={activeNav === 'work'}
            onClick={() => scrollToSection('work')}
          >
            Work &amp; Labs
          </ZoopText>
          <ZoopText
            active={activeNav === 'arsenal'}
            onClick={() => scrollToSection('arsenal')}
          >
            Arsenal
          </ZoopText>
          <ZoopText
            active={activeNav === 'coredump'}
            onClick={() => scrollToSection('coredump')}
          >
            Core Dump
          </ZoopText>
          <ZoopText
            active={activeNav === 'contact'}
            onClick={() => scrollToSection('contact')}
          >
            Contact
          </ZoopText>
        </nav>

        <div className="nav-telemetry">
          <span className="telemetry-badge">
            <span className="pulse-dot" />
            INTERNSHIPS: OPEN
          </span>
          <span className="telemetry-clock">
            CBE {istTime} IST → UTC {utcTime}
          </span>
        </div>

        <div className="nav-actions">
          <button
            type="button"
            className="theme-toggle hoverable"
            onClick={() => handleToggleTheme()}
            onMouseEnter={() => soundEngine.playHover()}
            aria-label="Toggle Light and Dark Theme"
            title={`Switch to ${theme === 'dark' ? 'Light Swiss-Grid' : 'Dark Cyber-World'} mode`}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            <span>{theme === 'dark' ? 'GRID' : 'CYBER'}</span>
          </button>

          <div className="nav-email-wrap">
            <ZoopText href={`mailto:${PROFILE.email}`}>
              {PROFILE.email}
            </ZoopText>
          </div>
        </div>
      </header>

      {/* 3D Scene Hotspot Inspection Toast */}
      <AnimatePresence>
        {hotspotToast && (
          <motion.div
            className="hotspot-toast"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
          >
            <Sparkles size={14} />
            <span>3D Inspect: {hotspotToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === MAIN SCROLLABLE CONTENT === */}
      <main className="main-content">
        {/* STAGE 1 HERO: 3D PORTRAIT MODEL + YELLOW-ORANGE CURSOR LIGHT + INTRO + SCROLL PROMPT */}
        <section id="home" className="hero-portrait-section">
          <div className="hero-portrait-overlay">
            <motion.p
              className="hero-greeting"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.15 }}
            >
              Hello there — move your cursor to cast light,
            </motion.p>

            <motion.h1
              className="hero-portrait-title"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.35 }}
            >
              I&apos;m <span className="warm-amber-text">{PROFILE.name}</span>.
            </motion.h1>

            <motion.p
              className="hero-portrait-sub"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.55 }}
            >
              Cybersecurity student at{' '}
              <strong>{PROFILE.education.institution}</strong> &amp; aspiring{' '}
              <strong>Security Analyst</strong>. Open to internships.
            </motion.p>

            <motion.div
              className="hero-portrait-actions"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.75 }}
            >
              <button
                type="button"
                className="scroll-prompt-pill hoverable"
                onClick={() => {
                  soundEngine.playClick();
                  scrollToSection('cyber-land');
                }}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span className="mouse-outline">
                  <span className="mouse-wheel" />
                </span>
                <span>SCROLL TO ENTER CYBER LAND</span>
                <ArrowDown size={14} />
              </button>

              <button
                type="button"
                className={`btn-secondary hoverable ${jazzOn ? 'is-jazz-playing' : ''}`}
                onClick={() => {
                  soundEngine.playClick();
                  handleToggleJazz();
                }}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span>{jazzOn ? 'Pause Ambient Jazz' : 'Play Lo-Fi Jazz'}</span>
              </button>
            </motion.div>
          </div>
        </section>

        {/* STAGE 2: CYBER LAND TRANSITION PORTAL (3D HACKER SOC DESK ISLAND) */}
        <section id="cyber-land" className="cyber-land-section">
          <div className="cyber-land-card glass-card">
            <div className="hero-pill">
              <ShieldCheck size={14} />
              <span>WELCOME TO CYBER LAND // SOC COMMAND ISLAND</span>
            </div>

            <h2>
              Defending Networks, Hunting Packets &amp;{' '}
              <span className="accent-text">Hardening Systems</span>.
            </h2>

            <p className="hero-subtitle">
              {PROFILE.tagline}
            </p>

            <div className="hero-meta-chips">
              <span className="meta-chip">
                <Cpu size={13} /> {PROFILE.osSetup.primary} + {PROFILE.osSetup.secondary}
              </span>
              <span className="meta-chip">
                <GraduationCap size={13} /> {PROFILE.education.institution}
              </span>
            </div>

            <div className="hero-cta-row">
              <button
                type="button"
                className="btn-primary hoverable"
                onClick={() => {
                  soundEngine.playClick();
                  scrollToSection('work');
                }}
                onMouseEnter={() => soundEngine.playHover()}
              >
                Explore Security Labs
              </button>
              <button
                type="button"
                className="btn-secondary hoverable"
                onClick={() => {
                  const next = !terminalOpen;
                  soundEngine.playDrawerToggle(next);
                  setTerminalOpen(next);
                }}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <TerminalIcon size={15} />
                <span>Launch Shell Drawer</span>
              </button>
            </div>
          </div>
        </section>

        {/* PROFILE & SECURITY FOCUS SECTION */}
        <section id="about" className="content-section">
          <div className="section-header">
            <span className="section-kicker">01 // SECURITY PROFILE</span>
            <h2>Hands-On Defense &amp; Offensive Craft</h2>
            <p className="section-lead">
              Studying Cybersecurity at{' '}
              <strong>{PROFILE.education.institution}</strong> from{' '}
              <strong>
                {PROFILE.location.neighborhood}, {PROFILE.location.city}
              </strong>
              . Currently building deep practical skill across Blue Team monitoring,
              network/Wi-Fi defense, DFIR, pentesting, and AppSec — actively seeking{' '}
              <strong>Security Analyst / SOC internships</strong>.
            </p>
          </div>

          <div className="focus-grid">
            {PROFILE.focusAreas.map((area) => (
              <motion.article
                key={area.code}
                className="glass-card focus-card hoverable"
                whileHover={{ y: -4 }}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span className="focus-code">{area.code}</span>
                <h3>{area.title}</h3>
                <p>{area.desc}</p>
              </motion.article>
            ))}
          </div>

          <div className="glass-card status-banner">
            <div>
              <span className="status-label">WORKSTATION &amp; CERTIFICATIONS</span>
              <p>
                <strong>OS Stack:</strong> {PROFILE.osSetup.primary} &amp;{' '}
                {PROFILE.osSetup.secondary}. {PROFILE.certificationsNote}
              </p>
            </div>
            <span className="availability-tag">● OPEN TO INTERNSHIPS</span>
          </div>
        </section>

        {/* WORK & LABS SECTION (pierre.io-inspired list + cards) */}
        <section id="work" className="content-section">
          <div className="section-header">
            <span className="section-kicker">02 // WORK &amp; SECURITY LABS</span>
            <h2>Applied Case Studies &amp; Environments</h2>
            <div className="filter-row">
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
                  className={`filter-chip hoverable ${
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
          </div>

          <div className="labs-grid">
            {filteredLabs.map((lab) => (
              <motion.article
                key={lab.id}
                layout
                className="glass-card lab-card hoverable"
                whileHover={{ y: -4 }}
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  soundEngine.playClick();
                  setActiveLab(lab);
                }}
              >
                <div className="lab-card-top">
                  <span className="lab-category">
                    {lab.featured && <span className="featured-star">⚹ </span>}
                    {lab.category}
                  </span>
                  <span className="lab-year">{lab.year}</span>
                </div>
                <h3>{lab.title}</h3>
                <p>{lab.summary}</p>
                <div className="stack-tags">
                  {lab.stack.map((tech) => (
                    <span key={tech} className="stack-tag">
                      {tech}
                    </span>
                  ))}
                </div>
                <span className="lab-cta">Inspect Case Study →</span>
              </motion.article>
            ))}
          </div>
        </section>

        {/* SECURITY ARSENAL SECTION (pierre.io Services-style matrix) */}
        <section id="arsenal" className="content-section">
          <div className="section-header">
            <span className="section-kicker">03 // SECURITY ARSENAL</span>
            <h2>Tools, Telemetry &amp; Languages</h2>
            <p className="section-lead">
              {hoveredTool
                ? `${hoveredTool.name} — ${hoveredTool.role}`
                : 'Hover any tool below to inspect how I apply it across SOC, network forensics, and pentesting workflows.'}
            </p>
          </div>

          <div className="arsenal-grid">
            {SKILL_GROUPS.map((group) => (
              <div key={group.category} className="glass-card arsenal-col">
                <h3>{group.category}</h3>
                <p className="arsenal-sub">{group.subtitle}</p>
                <ul className="arsenal-list">
                  {group.items.map((item) => (
                    <li
                      key={item.name}
                      className="arsenal-item hoverable"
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
                      <span className="arsenal-bullet">›</span>
                      <span>{item.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* CORE DUMP SECTION (pierre.io Core Dump reimagined as SOC & Security Notes) */}
        <section id="coredump" className="content-section">
          <div className="section-header">
            <span className="section-kicker">04 // CORE DUMP</span>
            <h2>Triage Playbooks &amp; Field Notes</h2>
            <p className="section-lead">
              Technical breakdowns on packet forensics, L1 SOC alert triage, Hyprland
              security ergonomics, and scan detection signatures.
            </p>
          </div>

          <div className="coredump-grid">
            {CORE_DUMP_ENTRIES.map((entry) => (
              <motion.article
                key={entry.id}
                className="glass-card coredump-card hoverable"
                whileHover={{ y: -4 }}
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  soundEngine.playClick();
                  setActiveDump(entry);
                }}
              >
                <div className="coredump-meta">
                  <span className="coredump-code">{entry.code}</span>
                  <span>{entry.readTime}</span>
                </div>
                <h3>{entry.title}</h3>
                <p>{entry.excerpt}</p>
                <div className="coredump-footer">
                  <span className="stack-tag">{entry.tag}</span>
                  <span className="lab-cta">Read Note →</span>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        {/* CONTACT SECTION */}
        <section id="contact" className="content-section contact-section">
          <div className="glass-card contact-card">
            <span className="section-kicker">05 // ESTABLISH CONTACT</span>
            <h2>Let&apos;s Connect for Security Internships &amp; Collaborations</h2>
            <p>
              Based in{' '}
              <strong>
                {PROFILE.location.neighborhood}, {PROFILE.location.city}
              </strong>{' '}
              ({PROFILE.location.tzLabel}). Open to SOC Analyst, Blue Team, Network
              Security, and AppSec internships or entry-level opportunities.
            </p>

            <div className="contact-actions">
              <button
                type="button"
                className="btn-primary hoverable"
                onClick={handleCopyEmail}
                onMouseEnter={() => soundEngine.playHover()}
              >
                {copiedEmail ? <Check size={15} /> : <Copy size={15} />}
                <span>{copiedEmail ? 'Email Copied!' : PROFILE.email}</span>
              </button>

              <a
                href={PROFILE.github}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary hoverable"
                onClick={() => soundEngine.playClick()}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span>GitHub (@{PROFILE.handle})</span>
                <ExternalLink size={14} />
              </a>

              <a
                href={PROFILE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary hoverable"
                onClick={() => soundEngine.playClick()}
                onMouseEnter={() => soundEngine.playHover()}
              >
                <span>LinkedIn</span>
                <ExternalLink size={14} />
              </a>
            </div>

            <div className="contact-location-line">
              <MapPin size={14} />
              <span>
                {PROFILE.location.neighborhood}, {PROFILE.location.city} ·{' '}
                {PROFILE.education.institution}
              </span>
            </div>
          </div>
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
              initial={{ scale: 0.94, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 16 }}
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
              <span className="section-kicker">
                {activeLab.category} · {activeLab.year}
              </span>
              <h3>{activeLab.title}</h3>
              <p className="modal-summary">{activeLab.summary}</p>
              <h4>Key Engineering &amp; Analyst Takeaways</h4>
              <ul className="modal-list">
                {activeLab.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
              <div className="stack-tags">
                {activeLab.stack.map((tech) => (
                  <span key={tech} className="stack-tag">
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
              initial={{ scale: 0.94, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 16 }}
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
              <span className="section-kicker">
                {activeDump.code} · {activeDump.readTime}
              </span>
              <h3>{activeDump.title}</h3>
              <div className="modal-prose">
                {activeDump.content.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
              <h4>Sample Analyst Commands</h4>
              <div className="modal-code-box">
                {activeDump.commands.map((c, i) => (
                  <code key={i}>$ {c}</code>
                ))}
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
