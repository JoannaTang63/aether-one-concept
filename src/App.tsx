import { useEffect, useRef, useState, type PointerEvent } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowUpRight, ArrowLeft, ArrowRight, Maximize2, Minimize2, Menu, Plus, RotateCcw, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { chapters, createExperienceState, getChapter } from './animation/story';
import { createExperience } from './three/experience';

gsap.registerPlugin(ScrollTrigger);

const details = [
  { title: 'Monocoque arc', text: 'One uninterrupted metal arc. A soft inner lining balances structure with all-day comfort.', tag: '01 / FORM' },
  { title: 'Precision pivot', text: 'A compact, three-axis hinge follows the movement of the head. Every connection is considered.', tag: '02 / MOVEMENT' },
  { title: 'Acoustic seal', text: 'Sculpted memory-foam cushions create a gentle, enclosed listening space without the pressure.', tag: '03 / COMFORT' },
];

export default function App() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const track = useRef<HTMLElement>(null);
  const panelRefs = useRef<(HTMLElement | null)[]>([]);
  const hotspotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const state = useRef(createExperienceState());
  const [chapter, setChapter] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [finish, setFinish] = useState(0);
  const [hotspot, setHotspot] = useState<number | null>(null);
  const [exploded, setExploded] = useState<boolean | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reduced, setReduced] = useState(state.current.reducedMotion);
  const drag = useRef({ active: false, x: 0, y: 0, originX: 0, originY: 0, previousX: 0, velocity: 0 });
  const scrollRef = useRef<ScrollTrigger | null>(null);
  const fullscreenScroll = useRef(0);
  const activeRef = useRef(0);
  const immersive = fullscreen;

  useEffect(() => {
    if (!canvas.current) return;
    let cleanup: (() => void) | undefined;
    try {
      cleanup = createExperience(canvas.current, state.current, () => hotspotRefs.current, () => setReady(true), () => setFailed(true));
    } catch (error) {
      console.error('The 3D experience could not be started.', error);
      setFailed(true);
    }
    return () => cleanup?.();
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { state.current.reducedMotion = media.matches; setReduced(media.matches); };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const context = gsap.context(() => {
      const update = () => {
        const progress = state.current.progress;
        const current = Math.max(0, getChapter(progress));
        if (activeRef.current !== current) {
          activeRef.current = current;
          state.current.manualExplosion = null;
          gsap.killTweensOf(state.current, 'dragX,dragY');
          state.current.dragX = 0;
          state.current.dragY = 0;
          setExploded(null);
          setChapter(current);
          setHotspot(null);
        }
        panelRefs.current.forEach((panel, index) => {
          if (!panel) return;
          const segment = chapters[index];
          const entering = index === 0 ? 1 : Math.min(1, (progress - segment.start) / 0.022);
          const leaving = index === 5 ? 1 : Math.min(1, (segment.end - progress) / 0.022);
          const opacity = index === current ? Math.max(0, Math.min(entering, leaving)) : 0;
          panel.style.opacity = String(opacity);
          panel.style.transform = reduced ? 'none' : `translateY(${(1 - opacity) * 22}px)`;
          panel.style.visibility = index === current ? 'visible' : 'hidden';
        });
        root.current?.style.setProperty('--scroll', String(progress));
        const blue = Math.max(0, 1 - Math.abs(progress - 0.735) / 0.10);
        root.current?.style.setProperty('--immersion', String(blue));
      };
      const tween = gsap.to(state.current, {
        progress: 1, ease: 'none', onUpdate: update,
        scrollTrigger: {
          trigger: track.current, start: 'top top', end: 'bottom bottom', scrub: reduced ? true : 0.85,
          invalidateOnRefresh: true,
        },
      });
      scrollRef.current = tween.scrollTrigger ?? null;
      update();
      document.fonts.ready.then(() => ScrollTrigger.refresh());
    }, root);
    return () => context.revert();
  }, [reduced]);

  useEffect(() => {
    if (hotspot === null) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { hotspotRefs.current[hotspot]?.focus(); setHotspot(null); } };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [hotspot]);

  useEffect(() => {
    if (!fullscreen) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const exit = (event: KeyboardEvent) => { if (event.key === 'Escape') leaveFullscreen(); };
    const change = () => { if (!document.fullscreenElement) { state.current.fullscreen = false; setFullscreen(false); requestAnimationFrame(() => window.scrollTo(0, fullscreenScroll.current)); } };
    window.addEventListener('keydown', exit);
    document.addEventListener('fullscreenchange', change);
    return () => {
      document.body.style.overflow = original;
      window.removeEventListener('keydown', exit);
      document.removeEventListener('fullscreenchange', change);
      document.querySelector<HTMLButtonElement>('.fullscreen-button')?.focus();
    };
  }, [fullscreen]);

  function navigate(index: number) {
    setMenu(false);
    const trigger = scrollRef.current;
    if (!trigger) return;
    window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * chapters[index].progress, behavior: reduced ? 'instant' : 'smooth' });
  }

  function changeFinish(value: number) {
    setFinish(value);
    state.current.finish = value;
  }

  function toggleExplosion(value: boolean) {
    setExploded(value);
    state.current.manualExplosion = value ? 1 : 0;
  }

  async function enterFullscreen() {
    fullscreenScroll.current = window.scrollY;
    state.current.fullscreen = true;
    setFullscreen(true);
    setHotspot(null);
    try { if (document.fullscreenEnabled) await root.current?.requestFullscreen(); } catch { /* The full-viewport experience remains available without the Fullscreen API. */ }
  }

  function leaveFullscreen() {
    state.current.fullscreen = false;
    state.current.dragX = 0;
    state.current.dragY = 0;
    setFullscreen(false);
    if (document.fullscreenElement) void document.exitFullscreen();
    requestAnimationFrame(() => window.scrollTo(0, fullscreenScroll.current));
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    gsap.killTweensOf(state.current, 'dragX,dragY');
    drag.current = { active: true, x: event.clientX, y: event.clientY, originX: state.current.dragX, originY: state.current.dragY, previousX: event.clientX, velocity: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.classList.add('dragging');
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current.active) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    drag.current.velocity = (event.clientX - drag.current.previousX) * 0.009;
    drag.current.previousX = event.clientX;
    state.current.dragX = chapter === 2 && !fullscreen ? Math.max(-0.45, Math.min(0.45, drag.current.originX + dx * 0.009)) : drag.current.originX + dx * 0.009;
    state.current.dragY = Math.max(-0.8, Math.min(0.8, drag.current.originY + (event.pointerType === 'touch' ? 0 : dy * 0.005)));
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    drag.current.active = false;
    event.currentTarget.classList.remove('dragging');
    if (!reduced) {
      const next = state.current.dragX + drag.current.velocity * 7;
      gsap.to(state.current, { dragX: chapter === 2 && !fullscreen ? Math.max(-0.45, Math.min(0.45, next)) : next, duration: 0.7, ease: 'power3.out' });
    }
  }

  return (
    <div ref={root} className={`experience ${ready ? 'is-ready' : ''} ${immersive ? 'is-immersive' : ''} ${failed ? 'has-fallback' : ''}`} data-chapter={chapter}>
      <a href="#story" className="skip-link" onClick={() => navigate(1)}>Skip to product story</a>
      <div className="atmosphere" aria-hidden="true"><div className="blue-atmosphere" /><div className="horizon" /></div>
      <div className="scene-canvas"><canvas ref={canvas} aria-label="Interactive three-dimensional AETHER ONE headphones" /></div>
      {failed && <div className="webgl-fallback" role="status"><span className="eyebrow">AETHER ONE / CONCEPT STUDY</span><h2>A new perspective<br />on listening.</h2><p>3D rendering is unavailable in this browser. Try a WebGL-enabled browser to explore the product; the design story remains available below.</p></div>}
      <header className="site-header">
        <button className="brand" onClick={() => navigate(0)} aria-label="Joanna Tang — back to introduction">
          <svg width="27" height="29" viewBox="0 0 27 29" fill="none" aria-hidden="true"><path d="M2 26 13.5 3 25 26M7.5 17h12M13.5 3v23" stroke="currentColor" strokeWidth="1.15" /></svg>
          <span>JOANNA TANG<span className="brand-sub">INDEPENDENT CONCEPT LAB</span></span>
        </button>
        <nav className="desktop-nav" aria-label="Main navigation">
          <button onClick={() => navigate(2)} aria-current={chapter === 2 ? 'location' : undefined}>Design</button>
          <button onClick={() => navigate(3)} aria-current={chapter === 3 ? 'location' : undefined}>Acoustics</button>
          <button onClick={() => navigate(4)} aria-current={chapter === 4 ? 'location' : undefined}>Experience</button>
        </nav>
        <button className="header-cta" onClick={() => navigate(5)}>Explore Aether One <ArrowUpRight size={14} /></button>
        <Dialog open={menu} onOpenChange={setMenu}>
          <DialogTrigger asChild><button className="mobile-menu icon-button" aria-label="Open navigation"><Menu size={22} /></button></DialogTrigger>
          <DialogContent className="concept-dialog nav-dialog"><DialogTitle>Explore Aether One</DialogTitle><DialogDescription>Six chapters. One continuous form.</DialogDescription><nav aria-label="Mobile navigation">{chapters.map((item, index) => <button key={item.id} onClick={() => navigate(index)}><span>0{index + 1}</span>{item.label}<ArrowUpRight size={20} /></button>)}</nav></DialogContent>
        </Dialog>
      </header>

      <main ref={track} id="story" className="scroll-track">
        <div className="story-viewport">
          <section ref={element => { panelRefs.current[0] = element; }} className="story-panel hero-panel" aria-hidden={chapter !== 0} aria-labelledby="hero-title">
            <div className="hero-copy">
              <div className="eyebrow"><span className="tiny-line" /> CONCEPT 001 — A NEW FREQUENCY</div>
              <h1 id="hero-title"><span>BEYOND</span><span className="outlined-word">SOUND<span className="blue-period">.</span></span></h1>
              <div className="hero-description"><span className="product-label">AETHER ONE</span><p>Experience the future of listening.</p></div>
              <button className="explore-button" onClick={() => navigate(1)}><span className="circle-arrow"><ArrowDown size={18} /></span><span>EXPLORE THE EXPERIENCE</span></button>
            </div>
            <div className="product-caption"><span className="caption-line" /><span>WIRELESS OVER-EAR HEADPHONES<br /><strong>ENGINEERED IN IMAGINATION.</strong></span></div>
            <div className="hero-footnote"><span className="footnote-cross">+</span><span>A study in sound, space<br />and everything in between.</span></div>
          </section>

          <section ref={element => { panelRefs.current[1] = element; }} className="story-panel" aria-hidden={chapter !== 1} aria-labelledby="arrival-title">
            <div className="chapter-copy"><span className="eyebrow">01 / ARRIVAL</span><h2 id="arrival-title">A SINGLE<br /><span className="muted-title">ARC.</span></h2><p className="chapter-description">Two chambers.<br />One uninterrupted form.</p><div className="editorial-note"><span>01—A</span><p>Reduced to its essence.<br />Designed to disappear.</p></div></div>
            <div className="product-caption"><span className="caption-line" /><span>ONE CONTINUOUS SILHOUETTE<br /><strong>NOTHING MORE. NOTHING LESS.</strong></span></div>
          </section>

          <section ref={element => { panelRefs.current[2] = element; }} className="story-panel" aria-hidden={chapter !== 2} aria-labelledby="design-title">
            <div className="chapter-copy"><span className="eyebrow">02 / INDUSTRIAL DESIGN</span><h2 id="design-title">PRECISION,<br /><span className="muted-title">FELT.</span></h2><p className="chapter-description">Every radius, seam and pivot<br />exists for a reason.</p><div className="material-list"><span><i /> ANODIZED METAL</span><span><i /> SMOKED GLASS</span><span><i /> MEMORY FOAM</span></div><p className="interaction-note"><Plus size={13} /> SELECT A DETAIL TO LOOK CLOSER</p></div>
          </section>

          <section ref={element => { panelRefs.current[3] = element; }} className="story-panel" aria-hidden={chapter !== 3} aria-labelledby="acoustics-title">
            <div className="chapter-copy"><span className="eyebrow">03 / ACOUSTICS</span><h2 id="acoustics-title">SILENCE,<br /><span className="muted-title">ENGINEERED.</span></h2><p className="chapter-description">A world of detail.<br />Hidden in plain sight.</p><div className="segmented-control"><button aria-pressed={exploded === true} onClick={() => toggleExplosion(true)}><Plus size={14} /> EXPLODE</button><button aria-pressed={exploded === false} onClick={() => toggleExplosion(false)}><RotateCcw size={13} /> ASSEMBLE</button></div><div className="acoustic-legend"><span><b>01</b> SMOKED GLASS SHELL</span><span><b>02</b> 40 MM CONCEPT DRIVER</span><span><b>03</b> DUAL ACOUSTIC CHAMBERS</span></div><span className="concept-specs">Illustrative concept architecture.</span></div>
          </section>

          <section ref={element => { panelRefs.current[4] = element; }} className="story-panel" aria-hidden={chapter !== 4} aria-labelledby="immersion-title">
            <div className="chapter-copy"><span className="eyebrow">04 / IMMERSION</span><h2 id="immersion-title">LOST IN<br /><span className="muted-title">THE SIGNAL.</span></h2><p className="chapter-description">Spatial audio, rendered as light.<br />The outside world can wait.</p><div className="signal-mark" aria-hidden="true">{Array.from({ length: 28 }, (_, index) => <i key={index} style={{ height: `${8 + Math.sin(index * 0.68) ** 2 * 31}px`, animationDelay: `${index * 45}ms` }} />)}</div><span className="eyebrow signal-caption">AN EXPLORATION OF IMMERSIVE SOUND</span></div>
          </section>

          <section ref={element => { panelRefs.current[5] = element; }} className="story-panel configure-panel" aria-hidden={chapter !== 5} aria-labelledby="configure-title">
            <div className="chapter-copy"><span className="eyebrow">05 / CONFIGURATION</span><h2 id="configure-title">CHOOSE YOUR<br /><span className="muted-title">SILENCE.</span></h2><p className="chapter-description">Two finishes. One continuous form.</p><div className="finish-picker" role="group" aria-label="Headphone finish"><button aria-label="Obsidian finish" aria-pressed={finish === 0} className="finish-swatch obsidian" onClick={() => changeFinish(0)} /><button aria-label="Glacier finish" aria-pressed={finish === 1} className="finish-swatch glacier" onClick={() => changeFinish(1)} /><div aria-live="polite"><strong>{finish === 0 ? 'OBSIDIAN' : 'GLACIER'}</strong><span>{finish === 0 ? 'Anodized black. Polished steel.' : 'Glacier silver. Ice light.'}</span></div></div><div className="spec-row"><div><b>40<span>mm</span></b><small>DRIVER</small></div><div><b>38<span>h</span></b><small>PLAYBACK</small></div><div><b>248<span>g</span></b><small>WEIGHT</small></div></div><span className="concept-specs">Concept specifications · Adaptive ANC</span><Dialog><DialogTrigger asChild><button className="concept-button">PRE-ORDER — CONCEPT <ArrowUpRight size={16} /></button></DialogTrigger><DialogContent className="concept-dialog"><span className="eyebrow">IMAGINATION, NOT INVENTORY.</span><DialogTitle>A future possibility.<br />Not a product for sale.</DialogTitle><DialogDescription>AETHER ONE is a design concept by Joanna Tang, a university student and designer. This experience does not process orders, collect payment, or represent a real product. All specifications are fictional.</DialogDescription><DialogClose asChild><button className="concept-button">RETURN TO EXPERIENCE <ArrowRight size={16} /></button></DialogClose></DialogContent></Dialog><p className="purchase-disclaimer">Concept study. No real orders.</p></div>
            <div className="viewer-caption"><span className="drag-symbol">↔</span> DRAG TO ROTATE · 360° <button aria-label="Reset product rotation" onClick={() => { state.current.dragX = 0; state.current.dragY = 0; }}><RotateCcw size={13} /></button></div>
          </section>
        </div>
      </main>

      {(chapter === 2 || chapter === 5 || immersive) && !failed && <div className={`drag-zone ${immersive ? 'fullscreen-drag' : ''}`} role="group" aria-label="Rotate product. Drag horizontally or use the arrow buttons." onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} />}
      {chapter === 2 && !immersive && !failed && <div className="hotspot-layer">{details.map((detail, index) => <button ref={element => { hotspotRefs.current[index] = element; }} key={detail.title} className={`hotspot ${hotspot === index ? 'selected' : ''}`} aria-label={`View ${detail.title}`} aria-expanded={hotspot === index} onClick={() => setHotspot(hotspot === index ? null : index)}><span>0{index + 1}</span><i /></button>)}{hotspot !== null && <aside className="hotspot-detail" aria-live="polite"><button className="detail-close icon-button" aria-label="Close detail" onClick={() => { hotspotRefs.current[hotspot]?.focus(); setHotspot(null); }}><X size={16} /></button><span className="eyebrow">{details[hotspot].tag}</span><h3>{details[hotspot].title}</h3><p>{details[hotspot].text}</p></aside>}</div>}
      {(chapter === 5 || immersive) && !failed && <div className="rotation-controls"><button aria-label="Rotate product left" onClick={() => { state.current.dragX -= Math.PI / 6; }}><ArrowLeft size={17} /></button><span>360° VIEW</span><button aria-label="Rotate product right" onClick={() => { state.current.dragX += Math.PI / 6; }}><ArrowRight size={17} /></button></div>}
      <nav className="chapter-rail" aria-label="Scene navigation">{chapters.map((item, index) => <button key={item.id} aria-label={`Go to ${item.label}`} aria-current={chapter === index ? 'step' : undefined} onClick={() => navigate(index)}><span>{String(index + 1).padStart(2, '0')}</span><i /></button>)}</nav>
      <div className="edition-label">DESIGNED TO FEEL DIFFERENT — EST. 2026</div>
      <footer className="experience-footer">
        <div className="footer-story"><span className="chapter-count">{String(chapter + 1).padStart(2, '0')}<i> / 06</i></span><div className="scroll-line"><span /></div><span className="footer-label">{chapter === 0 ? 'SCROLL TO DISCOVER' : chapters[chapter].label.toUpperCase()}</span></div>
        <Dialog><DialogTrigger asChild><button className="designer-credit"><span>AN INDEPENDENT STUDENT PROJECT</span><strong>Designed by Joanna Tang <ArrowUpRight size={12} /></strong></button></DialogTrigger><DialogContent className="concept-dialog designer-dialog"><span className="eyebrow">THE MIND BEHIND THE FORM</span><DialogTitle>Joanna Tang.</DialogTitle><DialogDescription>University student. Designer. Exploring the space between industrial design, sound and digital experience.</DialogDescription><p>AETHER ONE is an independent student concept study under the Joanna Tang brand. A speculative product, brought to life through an interactive design experience.</p><div className="designer-signoff">© 2026 Joanna Tang <span>CONCEPT 001</span></div></DialogContent></Dialog>
        <button className="fullscreen-button" onClick={fullscreen ? leaveFullscreen : enterFullscreen} aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}>{fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}<span>{fullscreen ? 'EXIT FULLSCREEN' : 'FULLSCREEN'}</span></button>
      </footer>
      {immersive && <div className="immersive-label"><span>AETHER ONE</span><p>Drag to explore. Press Esc to return.</p></div>}
      {!ready && !failed && <div className="loading-status" role="status"><span /> SHAPING YOUR EXPERIENCE</div>}
    </div>
  );
}
