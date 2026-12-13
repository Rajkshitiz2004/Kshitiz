import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { sections, type Section } from './lib/sections';
import { startSmoothScroll } from './lib/scroll';
import { ScrollTrigger } from './lib/motion';
import { Preloader } from './sections/Preloader';
import { Navigation } from './sections/Navigation';
import { Hero } from './sections/Hero';
import { About } from './sections/About';
import { Projects } from './sections/Projects';
import { Reel } from './sections/Reel';
import { Journey } from './sections/Journey';
import { Education } from './sections/Education';
import { Resume } from './sections/Resume';
import { Contact } from './sections/Contact';
import { Pipeline } from './components/ui/Pipeline';
import { StarStreaks } from './components/ui/StarStreaks';
import { NovaCursor } from './components/ui/NovaCursor';
import { portfolio } from './data/portfolio.config';

export default function App() {
  const [ready, setReady] = useState(false);
  const done = useCallback(() => setReady(true), []);
  const pipelineRef = useRef<HTMLDivElement>(null);

  useEffect(() => startSmoothScroll(), []);
  // Positions can shift while fonts and scenes load.
  useEffect(() => {
    if (ready) ScrollTrigger.refresh();
  }, [ready]);

  const render = (section: Section, index: number): ReactNode => {
    const props = { section };
    switch (section.id) {
      case 'hero':
        return <Hero {...props} key={section.id} ready={ready} />;
      case 'about': {
        const next1 = sections[index + 1];
        const next2 = sections[index + 2];
        if (next1?.id === 'projects') {
          return (
            <div ref={pipelineRef} key="about-projects-pipeline" className="relative">
              <Pipeline containerRef={pipelineRef} />
              <About {...props} />
              <Reel />
              <Projects section={next1} />
            </div>
          );
        }
        if (next1?.id === 'education' && next2?.id === 'projects') {
          return (
            <div ref={pipelineRef} key="about-projects-pipeline" className="relative">
              <Pipeline containerRef={pipelineRef} />
              <About {...props} />
              <Education section={next1} />
              <Reel />
              <Projects section={next2} />
            </div>
          );
        }
        return <About {...props} key={section.id} />;
      }
      case 'projects': {
        const prev1 = sections[index - 1]?.id;
        const prev2 = sections[index - 2]?.id;
        if (prev1 === 'about' || (prev1 === 'education' && prev2 === 'about')) return null;
        return (
          <div ref={pipelineRef} key={section.id} className="relative">
            <Pipeline containerRef={pipelineRef} />
            <Reel />
            <Projects {...props} />
          </div>
        );
      }
      case 'skills': {
        // Education directly after Skills shares the 3D stage, so the boy can land in it.
        const following = sections[index + 1];
        const next = following?.id === 'education' ? following : undefined;
        return (
          <Journey {...props} key={section.id} next={next}>
            {next && <Education section={next} />}
          </Journey>
        );
      }
      case 'education': {
        // Already rendered inside the about->projects pipeline or skills journey when adjacent.
        const prev = sections[index - 1]?.id;
        const next = sections[index + 1]?.id;
        if (prev === 'skills' || (prev === 'about' && next === 'projects')) return null;
        return <Education {...props} key={section.id} />;
      }
      case 'resume':
        return <Resume {...props} key={section.id} />;
      case 'contact':
        return <Contact {...props} key={section.id} />;
    }
  };

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Preloader onDone={done} />
      <Navigation />
      <div className="backdrop" aria-hidden="true">
        {portfolio.background && <img src={portfolio.background} alt="" />}
      </div>
      <StarStreaks />
      <NovaCursor />
      <main id="main" tabIndex={-1}>
        {sections.map(render)}
      </main>
    </>
  );
}
