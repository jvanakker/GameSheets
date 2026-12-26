import { useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { sheet, type Color } from './sheet.ts';
import { translations, type Language } from './i18n.ts';
import { defaultStyles, readStyles, styleControls, styleEditorEnabled, styleKeys, styleStorageKey } from './styleSettings.ts';
import {
  calculateScore, canMark, colorReward, columnReward,
  commit, newHistory, redo, restoreHistory, undo, type GameAction, type GameHistory,
} from './game.ts';

const storageKey = 'game-sheets.level-1.v1';
const labelsKey = 'game-sheets.color-labels';
const languageKey = 'game-sheets.language';
const themeKey = 'game-sheets.theme';
const installBannerKey = 'game-sheets.install-banner-dismissed';

type Theme = 'dark' | 'light';

function isIOSInSafari(): boolean {
  const { userAgent, platform, maxTouchPoints } = navigator;
  const isIOS = /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  const isSafari = /Version\/.*Safari\//.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
  const isStandalone = (navigator as Navigator & { standalone?: boolean }).standalone ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches;

  return isIOS && isSafari && !isStandalone;
}

function readHistory(): GameHistory {
  try {
    return restoreHistory(JSON.parse(localStorage.getItem(storageKey) ?? 'null'));
  } catch {
    return newHistory();
  }
}

function Modal({ title, closeLabel, children, onClose, side = false }: {
  title: ReactNode;
  closeLabel: string;
  children: ReactNode;
  onClose: () => void;
  side?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} className={side ? 'dialog side-menu' : 'dialog'} aria-labelledby="dialog-title"
      onClick={event => {
        if (side && event.target === event.currentTarget) onClose();
      }}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}>
      <div className="dialog-heading">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-button close-button" type="button" onClick={onClose} aria-label={closeLabel} />
      </div>
      {children}
    </dialog>
  );
}

type OpenDialog =
  | { kind: 'score' | 'finish' | 'new' | 'help' | 'install' | 'menu' }
  | { kind: 'claim'; name: string; action: GameAction };

function formatScore(value: number): string {
  return String(value).replace('-', '−');
}

function ScoreCounter({ total, fadeMs }: { total: number; fadeMs: number }) {
  const [displayed, setDisplayed] = useState(total);
  const [direction, setDirection] = useState('');
  const current = useRef(total);
  const previousTotal = useRef(total);
  const counter = useRef<HTMLSpanElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const previous = previousTotal.current;
    if (previous === total) return;
    previousTotal.current = total;
    const start = current.current;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) {
      current.current = total;
      setDisplayed(total);
      return;
    }

    const duration = 390;
    const rising = total > previous;
    setDirection(rising ? '↑' : '↓');
    const tint = rising ? 'var(--score-gain)' : 'var(--score-loss)';
    const tintDuration = duration + 180;
    const fadeDuration = tintDuration + fadeMs;
    const fadeStart = tintDuration / fadeDuration;
    const fade = counter.current?.animate([
      { color: tint },
      { color: tint, offset: fadeStart },
      { color: 'var(--score-text)' },
    ], { duration: fadeDuration });
    const arrowFade = arrow.current?.animate([
      { opacity: 1 },
      { opacity: 1, offset: fadeStart },
      { opacity: 0 },
    ], { duration: fadeDuration });
    const pulse = counter.current?.animate([
      { transform: 'scale(1)' },
      { transform: 'scale(1.3)', offset: 0.4 },
      { transform: 'scale(1)' },
    ], { duration, easing: 'ease-out' });
    const started = performance.now();
    let frame = requestAnimationFrame(count);

    function count(now: number) {
      const progress = Math.min(1, Math.max(0, (now - started) / duration));
      const eased = 1 - (1 - progress) ** 2;
      current.current = Math.round(start + (total - start) * eased);
      setDisplayed(current.current);
      if (progress < 1) frame = requestAnimationFrame(count);
    }

    return () => {
      cancelAnimationFrame(frame);
      pulse?.cancel();
      fade?.cancel();
      arrowFade?.cancel();
    };
  }, [total, fadeMs]);

  return (
    <>
      <span ref={counter} className="score-reading" aria-hidden="true">
        <strong>{formatScore(displayed)}</strong>
        <span ref={arrow} className="score-arrow">{direction}</span>
      </span>
      <span className="score-announcement" role="status">{formatScore(total)}</span>
    </>
  );
}

function touchInsideCell(event: TouchEvent<HTMLButtonElement>): boolean {
  const touch = event.changedTouches[0];
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  return touch.clientX >= left && touch.clientX < right &&
    touch.clientY >= top && touch.clientY < bottom;
}

export default function App() {
  const [history, setHistory] = useState(readHistory);
  const touchStart = useRef<HTMLButtonElement | null>(null);
  const [language, setLanguage] = useState<Language>(() => {
    try { return localStorage.getItem(languageKey) === 'en' ? 'en' : 'nl'; } catch { return 'nl'; }
  });
  const [theme, setTheme] = useState<Theme>(() => {
    try { return localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
  });
  const t = translations[language];
  const [styles, setStyles] = useState(readStyles);
  const [showStyles, setShowStyles] = useState(false);
  const [showLabels, setShowLabels] = useState(() => {
    try { return localStorage.getItem(labelsKey) === 'true'; } catch { return false; }
  });
  const [installBannerDismissed, setInstallBannerDismissed] = useState(() => {
    try { return localStorage.getItem(installBannerKey) === 'true'; } catch { return false; }
  });
  const canShowInstallHelp = isIOSInSafari();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [notice, setNotice] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const state = history.present;
  const score = useMemo(() => calculateScore(state), [state]);
  const endReached = score.completedColors.length >= 2;
  const previousScore = useRef(score);
  const [celebrating, setCelebrating] = useState<(number | Color)[]>([]);

  useEffect(() => {
    const before = previousScore.current;
    previousScore.current = score;
    if (before === score || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const previous = [...before.completedColumns, ...before.completedColors];
    const completed = [...score.completedColumns, ...score.completedColors];
    setCelebrating(active => completed.filter(id => active.includes(id) || !previous.includes(id)));
  }, [score]);

  function finishCelebration(id: number | Color) {
    setCelebrating(active => active.filter(item => item !== id));
  }

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--unchecked-intensity', `${styles.unchecked}%`);
    root.style.setProperty('--checked-intensity', `${styles.checked}%`);
    root.style.setProperty('--cell-scale', String(styles.cellScale / 100));
    if (styleEditorEnabled) {
      try { localStorage.setItem(styleStorageKey, JSON.stringify(styles)); } catch { /* Preference remains usable in memory. */ }
    }
  }, [styles]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(history));
      setStorageFailed(false);
    } catch {
      setStorageFailed(true);
    }
  }, [history]);

  useEffect(() => {
    try { localStorage.setItem(labelsKey, String(showLabels)); } catch { /* Preference remains usable in memory. */ }
  }, [showLabels]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t.pageTitle;
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.description);
    try { localStorage.setItem(languageKey, language); } catch { /* Preference remains usable in memory. */ }
  }, [language, t]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--background').trim());
    try { localStorage.setItem(themeKey, theme); } catch { /* Preference remains usable in memory. */ }
  }, [theme]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(false), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function act(action: GameAction) {
    setHistory(current => commit(current, action));
    setNotice(false);
  }

  function markCell(index: number) {
    if (state.finished) return;
    if (!canMark(state, index)) {
      setNotice(true);
      return;
    }
    act({ type: 'mark', index });
  }

  function startCellTouch(event: TouchEvent<HTMLButtonElement>) {
    touchStart.current = event.touches.length === 1 && touchInsideCell(event)
      ? event.currentTarget
      : null;
  }

  function endCellTouch(event: TouchEvent<HTMLButtonElement>, index: number) {
    // A synthesized click can snap to a nearby button even when the finger was in a gap.
    event.preventDefault();
    const start = touchStart.current;
    touchStart.current = null;
    if (start === event.currentTarget && event.touches.length === 0 && touchInsideCell(event)) {
      markCell(index);
    }
  }

  function claim(action: GameAction, name: string, complete: boolean, claimed: boolean) {
    if (state.finished) return;

    if (complete && !claimed) {
      setDialog({ kind: 'claim', name, action });
      return;
    }

    act(action);
  }

  function closeDialog() {
    setDialog(null);
  }

  function dismissInstallBanner() {
    setInstallBannerDismissed(true);
    try { localStorage.setItem(installBannerKey, 'true'); } catch { /* The banner remains dismissed in memory. */ }
  }

  function scoreDetails() {
    return (
      <div className="score-details">
        <div><span>{t.completedColumns}</span><strong>{score.columnPoints}</strong></div>
        <div><span>{t.colorBonuses}</span><strong>{score.colorPoints}</strong></div>
        <div><span>{t.unusedJokers} ({score.remainingJokers})</span><strong>+{score.remainingJokers}</strong></div>
        <div><span>{t.unmarkedStars} ({score.unmarkedStars})</span><strong>{formatScore(-score.starPenalty)}</strong></div>
        <div className="score-details-total"><span>{t.total}</span><strong>{formatScore(score.total)}</strong></div>
      </div>
    );
  }

  return (
    <main className="app-shell">
      <div className="game-layout">
        <section className="sheet-panel" aria-label={t.sheetLabel}>
          <div className="sheet-instructions">
            <span><span className="start-symbol">H</span> {t.placement}</span>
            <span className="claim-instruction">{t.claimInstruction}</span>
          </div>
          <div className="sheet-scroll">
            <div className="board-grid" role="group" aria-label={t.boardLabel}>
              {sheet.columns.map((letter, column) => {
                const complete = score.completedColumns.includes(column);
                const claimed = state.claimedColumns.includes(column);
                return (
                  <button type="button" key={`heading-${letter}`}
                    className={`column-heading ${column === sheet.startColumn ? 'start-column' : ''} ${claimed ? 'claimed' : ''} ${complete ? 'complete' : ''} ${celebrating.includes(column) ? 'celebrating' : ''}`}
                    aria-label={t.columnLabel(letter, complete, claimed)}
                    aria-pressed={claimed} disabled={state.finished}
                    onClick={() => claim({ type: 'claim-column', column }, t.columnName(letter), complete, claimed)}>
                    {letter}{complete && <span className="column-check" aria-hidden="true">✓</span>}
                  </button>
                );
              })}

              {sheet.cells.map((cell, index) => {
                const marked = state.marks[index];
                const playable = canMark(state, index);
                return (
                  <button type="button" key={cell.id}
                    className={`cell ${cell.color} ${cell.column === sheet.startColumn ? 'start-cell' : ''} ${marked ? 'marked' : ''} ${celebrating.includes(cell.color) ? 'celebrating' : ''}`}
                    aria-label={t.cellLabel(cell.id, cell.color, cell.star, marked)}
                    aria-pressed={marked} aria-disabled={!playable}
                    disabled={state.finished}
                    onTouchStart={startCellTouch}
                    onTouchCancel={() => { touchStart.current = null; }}
                    onTouchEnd={event => endCellTouch(event, index)}
                    onClick={() => markCell(index)}>
                    <span className="cell-face" aria-hidden="true">
                      {cell.star && <span className="star">★</span>}
                      {showLabels && <span className={`cell-label ${cell.star ? 'with-star' : ''}`}>{t.colorLabels[cell.color]}</span>}
                      {marked && <span className="cell-cross" />}
                    </span>
                  </button>
                );
              })}

              {sheet.columns.map((letter, column) => (
                <div key={`points-${letter}`} className={`column-points ${score.completedColumns.includes(column) ? 'earned' : ''}`}
                  aria-label={t.columnPoints(letter, score.completedColumns.includes(column), columnReward(state, column))}>
                  {columnReward(state, column)}
                </div>
              ))}
              {score.completedColumns.filter(column => celebrating.includes(column)).map(column => (
                <span key={column} className="column-glow" aria-hidden="true" style={{ gridColumn: `${column + 1} / span 1` }}
                  onAnimationEnd={() => finishCelebration(column)} />
              ))}
            </div>
          </div>
          <div className="sheet-footer">
            <span>{t.marks(state.marks.filter(Boolean).length, sheet.cells.length)}</span>
            <span className="status-message" role="status">{notice ? t.invalidPlacement : storageFailed ? t.saveUnavailable : ''}</span>
            <span>{t.starsRemaining(score.unmarkedStars)}</span>
          </div>
        </section>

        <aside className="score-panel" aria-label={t.scorePanel}>
          <button type="button" className="total-score" onClick={() => setDialog({ kind: 'score' })} aria-label={t.scoreLabel(score.total)}>
            <span>{state.finished ? t.finalScore : t.totalScore}</span>
            <ScoreCounter total={score.total} fadeMs={styles.scoreFade} />
            <span className="details-link">{t.details} <span aria-hidden="true">↗</span></span>
          </button>

          <section className="jokers" aria-label={t.jokers}>
            <div className="section-label"><h2>{t.jokers}</h2><span>{t.jokersRemaining(score.remainingJokers)}</span></div>
            <div className="joker-list">
              {Array.from({ length: sheet.jokerAllowance }, (_, index) => (
                <button type="button" key={index} className={`joker ${index < state.jokersUsed ? 'used' : ''}`}
                  aria-label={t.jokerLabel(index + 1, index < state.jokersUsed)}
                  aria-pressed={index < state.jokersUsed} disabled={state.finished}
                  onClick={() => act({ type: 'joker', index })}>{index < state.jokersUsed ? null : '!'}</button>
              ))}
            </div>
          </section>

          <section className="bonuses" aria-label={t.colorBonuses}>
            <div className="section-label"><h2>{t.colors}</h2><span>{score.completedColors.length}/2</span></div>
            <div className="bonus-list">
              {sheet.colors.map(color => {
                const complete = score.completedColors.includes(color);
                const claimed = state.claimedColors.includes(color);
                const reward = colorReward(state, color);
                return <button type="button" key={color} disabled={state.finished}
                  className={`bonus-row ${color} ${complete ? 'complete' : ''} ${celebrating.includes(color) ? 'celebrating' : ''}`}
                  aria-pressed={claimed} aria-label={t.colorBonusLabel(color, claimed, complete, reward)}
                  title={t.colorClaimTitle(color)}
                  onClick={() => claim({ type: 'claim-color', color }, t.colorName(color), complete, claimed)}>
                  {showLabels && <span className="bonus-label" aria-hidden="true">{t.colorLabels[color]}</span>}
                  {[5, 3].map(points => {
                    const earned = complete && points === reward;
                    return (
                      <span key={points} className={`bonus-value ${points > reward ? 'unavailable' : ''} ${earned ? 'earned' : ''}`}>
                        {points}
                        {earned && celebrating.includes(color) && <span className="bonus-glow" aria-hidden="true"
                          onAnimationEnd={() => finishCelebration(color)} />}
                      </span>
                    );
                  })}
                </button>;
              })}
            </div>
          </section>

          <div className="game-actions">
            {state.finished ? (
              <button type="button" className="primary-button" onClick={() => act({ type: 'resume' })}>{t.resume}</button>
            ) : (
              <button type="button" className="primary-button" onClick={() => setDialog({ kind: 'finish' })}>
                {endReached ? t.finalRoll : t.endGame}
              </button>
            )}
            <button type="button" className="icon-button menu-button" aria-label={t.menu} title={t.menu}
              aria-haspopup="dialog" onClick={() => setDialog({ kind: 'menu' })}>
              <span aria-hidden="true" />
            </button>
            {endReached && !state.finished && <p className="end-notice" role="status">{t.endNotice}</p>}
            {state.finished && <p className="end-notice">{t.finishedNotice}</p>}
          </div>
        </aside>
      </div>

      {styleEditorEnabled && showStyles && <aside className="style-panel" aria-labelledby="style-title">
        <button type="button" className="icon-button close-button" aria-label={t.close}
          onClick={() => setShowStyles(false)} />
        <details open>
          <summary id="style-title">{t.styleEditor}</summary>
          <div className="style-controls">
            {styleKeys.map(key => {
              const { min, max, step, unit } = styleControls[key];
              return (
                <label key={key}>
                  {t.styleLabels[key]}
                  <output>{styles[key]}{unit}</output>
                  <input type="range" min={min} max={max} step={step} value={styles[key]}
                    aria-valuetext={`${styles[key]}${unit}`}
                    onChange={event => setStyles({ ...styles, [key]: event.target.valueAsNumber })} />
                </label>
              );
            })}
            <button type="button" className="secondary-button" onClick={() => setStyles(defaultStyles)}>{t.resetStyles}</button>
          </div>
        </details>
      </aside>}

      {canShowInstallHelp && !installBannerDismissed && <section className="install-banner" aria-label={t.installTitle}>
        <div className="install-banner-copy">
          <h2>{t.installTitle}</h2>
          <p>{t.installBannerText}</p>
        </div>
        <button type="button" className="secondary-button install-help-button" onClick={() => setDialog({ kind: 'install' })}>{t.installAction}</button>
        <button type="button" className="icon-button close-button install-dismiss-button" onClick={dismissInstallBanner} aria-label={t.dismissInstallBanner} title={t.dismissInstallBanner} />
      </section>}

      {dialog?.kind === 'menu' && <Modal side title={<>Keer op Keer <span>{t.level}</span></>} closeLabel={t.close} onClose={closeDialog}>
        <p>{t.subtitle}</p>
        <div className="menu-actions">
          <button type="button" className="secondary-button" disabled={!history.past.length}
            onClick={() => { setHistory(undo); setNotice(false); closeDialog(); }}>
            <span aria-hidden="true">↶</span>{t.undo}
          </button>
          <button type="button" className="secondary-button" disabled={!history.future.length}
            onClick={() => { setHistory(redo); setNotice(false); closeDialog(); }}>
            <span aria-hidden="true">↷</span>{t.redo}
          </button>
          <button type="button" className="secondary-button label-button" aria-pressed={showLabels}
            onClick={() => setShowLabels(!showLabels)}>
            <span aria-hidden="true">Aa</span>{t.colorLabelsToggle}
          </button>
          <button type="button" className="secondary-button theme-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>{theme === 'dark' ? t.lightTheme : t.darkTheme}
          </button>
          <button type="button" className="secondary-button language-button" onClick={() => setLanguage(language === 'nl' ? 'en' : 'nl')}>
            <span aria-hidden="true">{language.toUpperCase()}</span>{t.language}
          </button>
          {styleEditorEnabled && <button type="button" className="secondary-button style-button" aria-pressed={showStyles}
            onClick={() => { setShowStyles(!showStyles); closeDialog(); }}>
            <span aria-hidden="true">⚙</span>{t.styleEditor}
          </button>}
          <button type="button" className="secondary-button help-button" onClick={() => setDialog({ kind: 'help' })}>
            <span aria-hidden="true">?</span>{t.howToPlay}
          </button>
          <button type="button" className="primary-button new-game-button" onClick={() => setDialog({ kind: 'new' })}>{t.newGame}</button>
        </div>
      </Modal>}
      {dialog?.kind === 'score' && <Modal title={t.scoreBreakdown} closeLabel={t.close} onClose={closeDialog}>{scoreDetails()}</Modal>}
      {dialog?.kind === 'finish' && <Modal title={t.finishGame} closeLabel={t.close} onClose={closeDialog}>
        <p>{t.finishInstruction}</p>
        {scoreDetails()}
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={closeDialog}>{t.keepPlaying}</button>
          <button type="button" className="primary-button" onClick={() => { act({ type: 'finish' }); closeDialog(); }}>{t.confirmScore}</button>
        </div>
      </Modal>}
      {dialog?.kind === 'new' && <Modal title={t.newGameQuestion} closeLabel={t.close} onClose={closeDialog}>
        <p>{t.resetWarning}</p>
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={closeDialog}>{t.cancel}</button>
          <button type="button" className="primary-button" onClick={() => { setHistory(newHistory()); setNotice(false); closeDialog(); }}>{t.newGame}</button>
        </div>
      </Modal>}
      {dialog?.kind === 'claim' && <Modal title={t.claimQuestion} closeLabel={t.close} onClose={closeDialog}>
        <p>{t.claimExplanation(dialog.name)}</p>
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={closeDialog}>{t.sameRoll}</button>
          <button type="button" className="primary-button" onClick={() => { act(dialog.action); closeDialog(); }}>{t.earlierRoll}</button>
        </div>
      </Modal>}
      {dialog?.kind === 'help' && <Modal title={t.helpTitle} closeLabel={t.close} onClose={closeDialog}>
        <ul className="help-list">
          {t.help.map(instruction => <li key={instruction}>{instruction}</li>)}
        </ul>
        <div className="dialog-actions">
          {canShowInstallHelp && <button type="button" className="secondary-button" onClick={() => setDialog({ kind: 'install' })}>{t.installTitle}</button>}
          <button type="button" className="primary-button" onClick={closeDialog}>{t.back}</button>
        </div>
      </Modal>}
      {dialog?.kind === 'install' && <Modal title={t.installTitle} closeLabel={t.close} onClose={closeDialog}>
        <p>{t.installExplanation}</p>
        <ol className="help-list">
          {t.installSteps.map(step => <li key={step}>{step}</li>)}
        </ol>
        <p>{t.installProgress}</p>
        <button type="button" className="primary-button" onClick={closeDialog}>{t.back}</button>
      </Modal>}
    </main>
  );
}
