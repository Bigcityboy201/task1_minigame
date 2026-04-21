import { useEffect, useMemo, useState } from 'react'
import './App.css'

const DEFAULT_POINTS = 5
const BOARD_WIDTH = 640
const BOARD_HEIGHT = 420
const CIRCLE_SIZE = 42

function parsePoints(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_POINTS
  return Math.floor(parsed)
}

function shuffle(array) {
  const output = [...array]
  for (let i = output.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[output[i], output[j]] = [output[j], output[i]]
  }
  return output
}

function generatePoints(total) {
  const labels = shuffle(Array.from({ length: total }, (_, i) => i + 1))
  const usableWidth = BOARD_WIDTH - CIRCLE_SIZE
  const usableHeight = BOARD_HEIGHT - CIRCLE_SIZE

  return labels.map((label, index) => ({
    id: `${label}-${index}-${Date.now()}`,
    label,
    left: Math.random() * usableWidth,
    top: Math.random() * usableHeight,
    state: 'active',
    countdownStart: null,
    fadeStart: null,
    removeAt: null,
    freezeValue: null,
  }))
}

function App() {
  const [pointsInput, setPointsInput] = useState(String(DEFAULT_POINTS))
  const [points, setPoints] = useState([])
  const [status, setStatus] = useState('idle') // idle | playing | cleared | over
  const [nextExpected, setNextExpected] = useState(1)
  const [time, setTime] = useState(0)
  const [autoPlay, setAutoPlay] = useState(false)
  const [tick, setTick] = useState(0)

  const totalPoints = useMemo(() => parsePoints(pointsInput), [pointsInput])

  const playGame = () => {
    setPoints(generatePoints(totalPoints))
    setStatus('playing')
    setNextExpected(1)
    setTime(0)
    setAutoPlay(false)
  }

  const restartGame = () => {
    playGame()
  }

  const handlePointClick = (label) => {
    if (status !== 'playing') return
    if (label !== nextExpected) {
      const now = Date.now()
      setPoints((current) =>
        current.map((point) =>
          point.label === label && point.state === 'active'
            ? { ...point, state: 'final', freezeValue: 3 }
            : point.state === 'countdown'
              ? {
                  ...point,
                  state: 'frozen',
                  freezeValue: Math.max(
                    0,
                    Number((3 - (now - point.countdownStart) / 1000).toFixed(1)),
                  ),
                }
              : point.state === 'fading'
                ? { ...point, state: 'frozen', freezeValue: 0 }
                : point,
        ),
      )
      setAutoPlay(false)
      setStatus('over')
      return
    }

    const now = Date.now()
    const isFinal = label === totalPoints
    setPoints((current) =>
      current.map((point) =>
        point.label === label && point.state === 'active'
          ? {
              ...point,
              state: 'countdown',
              countdownStart: now,
              fadeStart: now + 3000,
              removeAt: now + 5000,
              freezeValue: null,
            }
          : point,
      ),
    )

    if (isFinal) {
      setNextExpected(totalPoints + 1)
      return
    }

    setNextExpected((current) => current + 1)
  }

  const toggleAutoPlay = () => setAutoPlay((current) => !current)

  useEffect(() => {
    if (status !== 'playing') return undefined
    const timer = setInterval(() => setTime((current) => current + 0.1), 100)
    return () => clearInterval(timer)
  }, [status])

  useEffect(() => {
    if (status !== 'playing') return undefined
    const loop = setInterval(() => {
      const now = Date.now()
      setTick(now)
      setPoints((current) =>
        current.map((point) =>
          point.state === 'countdown' && point.fadeStart && point.fadeStart <= now
            ? { ...point, state: 'fading' }
            : point.state === 'fading' && point.removeAt && point.removeAt <= now
              ? { ...point, state: 'gone' }
              : point,
        ),
      )
    }, 100)
    return () => clearInterval(loop)
  }, [status])

  useEffect(() => {
    if (status !== 'playing' || nextExpected <= totalPoints) return
    const allGone = points.length > 0 && points.every((point) => point.state === 'gone')
    if (allGone) {
      setStatus('cleared')
    }
  }, [status, nextExpected, totalPoints, points])

  useEffect(() => {
    if (!autoPlay || status !== 'playing') return undefined
    const autoClick = setTimeout(() => handlePointClick(nextExpected), 260)
    return () => clearTimeout(autoClick)
  }, [autoPlay, nextExpected, status])

  const headerText =
    status === 'cleared' ? 'ALL CLEARED' : status === 'over' ? 'GAME OVER' : "LET'S PLAY"

  return (
    <main className="game">
      <h1 className={status === 'over' ? 'over-title' : status === 'cleared' ? 'cleared-title' : ''}>
        {headerText}
      </h1>

      <div className="controls">
        <label htmlFor="points">Points:</label>
        <input
          id="points"
          type="number"
          min="1"
          value={pointsInput}
          onChange={(event) => setPointsInput(event.target.value)}
          disabled={status === 'playing'}
        />
      </div>

      <p className="time">
        <span>Time:</span> {time.toFixed(1)}s
      </p>

      <div className="buttons">
        {status === 'idle' && (
          <button type="button" onClick={playGame}>
            PLAY
          </button>
        )}

        {status === 'playing' && (
          <>
            <button type="button" onClick={restartGame}>
              RESTART
            </button>
            <button type="button" onClick={toggleAutoPlay}>
              AUTO PLAY {autoPlay ? 'ON' : 'OFF'}
            </button>
          </>
        )}

        {(status === 'over' || status === 'cleared') && (
          <button type="button" onClick={restartGame}>
            RESTART
          </button>
        )}
      </div>

      <section className="board">
        {(status === 'playing' || status === 'over') &&
          points.map((point) => {
            if (point.state === 'gone') return null

            const isCountingDown = point.state === 'countdown'
            const isFading = point.state === 'fading'
            const isFinal = point.state === 'final'
            const isFrozen = point.state === 'frozen'
            const elapsed = point.countdownStart ? (tick - point.countdownStart) / 1000 : 0
            const countdown = isFinal
              ? 3
              : isFrozen
                ? (point.freezeValue ?? 0)
                : Math.max(0, 3 - elapsed)

            return (
              <button
                key={point.id}
                type="button"
                className={`point ${isCountingDown || isFading || isFinal || isFrozen ? 'removing' : ''} ${isFading ? 'fading' : ''}`}
                style={{ left: point.left, top: point.top }}
                onClick={() => handlePointClick(point.label)}
                disabled={point.state !== 'active' || status !== 'playing'}
              >
                {point.label}
                {(isCountingDown || isFinal || isFrozen) && (
                  <span className="countdown">{countdown.toFixed(1)}</span>
                )}
              </button>
            )
          })}
      </section>
    </main>
  )
}

export default App
