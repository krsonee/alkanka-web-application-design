import {
  FOOT,
  GOAL_DEPTH,
  GROUND,
  HEAD_R,
  METER_MAX,
  W,
  charAt,
  headY,
  noKeys,
  onGround,
  predictBall,
  statsOf,
  type BotLevel,
  type Keys,
  type World,
} from './engine'

export type BotMemory = {
  decideIn: number
  targetX: number
  kickCd: number
  kickHeld: boolean
  jumpCd: number
  powerWait: number
  cornerFor: number
  escapeTo: number | null
  escapeFor: number
  blockedFor: number
  backFor: number
}

export const newBotMemory = (): BotMemory => ({
  decideIn: 0,
  targetX: W / 2,
  kickCd: 0,
  kickHeld: false,
  jumpCd: 0,
  powerWait: -1,
  cornerFor: 0,
  escapeTo: null,
  escapeFor: 0,
  blockedFor: 0,
  backFor: 0,
})

/** react: steps between re-plans, noise: aim error in px, kick: chance to take a shot, slack: chance to idle a step. */
const LEVEL: Record<BotLevel, { react: number; noise: number; kick: number; slack: number; power: number; look: number }> = {
  easy: { react: 14, noise: 70, kick: 0.45, slack: 0.25, power: 220, look: 32 },
  mid: { react: 6, noise: 24, kick: 0.8, slack: 0.08, power: 90, look: 60 },
  hard: { react: 2, noise: 3, kick: 1, slack: 0.18, power: 20, look: 90 },
}

/**
 * Predictive bot: forecasts the ball, picks the earliest point it can reach on the far side of the ball
 * (so contact pushes the ball toward the rival goal), and defends its goal when a shot is coming.
 */
export function botInput(w: World, seat: 0 | 1, level: BotLevel, m: BotMemory): { keys: Keys; power: boolean } {
  // Kafa Topu's hard bot won 91% of matches; football gets a slightly looser hard level, basketball keeps the full one.
  const L = level === 'hard' && w.sport !== 'basket' ? { ...LEVEL.hard, react: 3, noise: 12, slack: 0.24 } : LEVEL[level]
  const k = noKeys()
  const me = w.p[seat]
  const rival = w.p[seat === 0 ? 1 : 0]
  const ball = w.ball
  const dir = seat === 1 ? -1 : 1
  const ownGoalX = seat === 1 ? W : 0
  const speed = 5.1 + 0.38 * statsOf(me).speed
  const path = predictBall(ball, w.sport, L.look)
  const lo = HEAD_R + GOAL_DEPTH * 0.6
  const hi = W - lo

  if (m.kickCd > 0) m.kickCd--
  if (m.jumpCd > 0) m.jumpCd--

  if (--m.decideIn <= 0) {
    m.decideIn = L.react
    const towardOwn = Math.sign(ball.vx) === -dir && Math.abs(ball.vx) > 2.5
    const ballBehind = (ball.x - me.x) * dir < -10
    let target: number | null = null

    if (towardOwn && ballBehind) {
      // Shot coming at goal with the bot on the wrong side: race back to the goal side of the ball.
      const pt = path[Math.min(path.length - 1, 18)]
      target = pt.x - dir * 50
    } else {
      for (let t = 4; t < path.length; t += 2) {
        const pt = path[t]
        if (pt.y < GROUND - FOOT - HEAD_R - 100) continue
        const want = pt.x - dir * 26
        if (Math.abs(want - me.x) <= speed * t + 10) {
          target = want
          break
        }
      }
      if (target === null) target = path[path.length - 1].x - dir * 26
    }
    // Goalkeeping: when the rival is clearly first to the ball, drop between the ball and the own goal instead of chasing.
    const rivalFirst = Math.abs(rival.x - ball.x) + 40 < Math.abs(me.x - ball.x)
    if (level !== 'easy' && rivalFirst && !ballBehind) target = ball.x - dir * Math.min(200, Math.abs(ball.x - ownGoalX) * 0.45)
    // The easy bot drifts home when the ball is deep in the other half.
    if (level === 'easy' && (ball.x - W / 2) * dir > 120) target = (target + (ownGoalX - dir * 220)) / 2
    target += (Math.random() - 0.5) * L.noise

    // Anti stalemate: pinning the ball in a corner for too long sends the bot out to open play.
    // Measured: in basketball the hard bot scores more when it keeps working the corner a little longer.
    const inCorner = (ball.x < 130 || ball.x > W - 130) && ball.y > GROUND - 150 && Math.abs(ball.x - me.x) < 140
    m.cornerFor = inCorner ? m.cornerFor + L.react : 0
    const cornerLimit = w.sport === 'basket' ? (level === 'hard' ? 80 : 50) : 110
    if (m.escapeTo === null && m.cornerFor > cornerLimit) {
      m.escapeTo = W * (0.35 + Math.random() * 0.3)
      m.escapeFor = 70
      m.cornerFor = 0
    }
    m.targetX = Math.max(lo, Math.min(hi, target))
  }

  let targetX = m.targetX
  if (m.escapeTo !== null) {
    targetX = m.escapeTo
    if (--m.escapeFor <= 0) m.escapeTo = null
  }

  // Measured: the idle share keeps the hard bot from locking onto the rival in football, but weakens it in basketball.
  const slackChance = level === 'hard' && w.sport === 'basket' ? 0 : L.slack
  const slacking = Math.random() < slackChance
  if (!slacking) {
    if (me.x < targetX - 10) k.right = true
    else if (me.x > targetX + 10) k.left = true
    else if (me.face !== dir && Math.abs(ball.x - me.x) < 140) {
      // Turn to face the rival goal before contact.
      if (dir === 1) k.right = true
      else k.left = true
    }
  }

  // Blocked by the rival on the way to the ball: hop over them, and if that keeps failing, back off and come again.
  const pushing = k.left || k.right
  const pushDir = k.right ? 1 : -1
  const rivalInWay = pushing && (rival.x - me.x) * pushDir > 0 && Math.abs(rival.x - me.x) < HEAD_R * 2.6
  m.blockedFor = rivalInWay && Math.abs(me.vx) < 1.5 ? m.blockedFor + 1 : Math.max(0, m.blockedFor - 2)
  if (m.backFor > 0) {
    m.backFor--
    const away = rival.x > me.x ? -1 : 1
    k.left = away === -1
    k.right = away === 1
  } else if (m.blockedFor > 14 && onGround(me) && m.jumpCd <= 0) {
    k.jump = true
    m.jumpCd = 30
    if (m.blockedFor > 50) {
      m.backFor = 22
      m.blockedFor = 0
    }
  }

  const hy = headY(me)
  // Running back past a low ball would shove it into the own net: hop over it instead, or wait if it is right at the line.
  const behind = (ball.x - me.x) * dir < 0
  const runningBack = (k.left && dir === 1) || (k.right && dir === -1)
  const lowBall = ball.y > hy - 10
  if (behind && runningBack && lowBall && Math.abs(ball.x - me.x) < 120) {
    const nearOwnLine = Math.abs(ball.x - ownGoalX) < GOAL_DEPTH + 90
    if (nearOwnLine && level !== 'hard') {
      k.left = false
      k.right = false
    } else if (onGround(me) && m.jumpCd <= 0) {
      k.jump = true
      m.jumpCd = 26
    }
  }
  // Jump when the forecast puts the ball over the head within reach.
  if (onGround(me) && m.jumpCd <= 0) {
    for (let t = 8; t <= 18 && t < path.length; t += 2) {
      const pt = path[t]
      if (Math.abs(pt.x - me.x) < 58 && pt.y < hy - 18 && pt.y > hy - 125) {
        if (level !== 'easy' || Math.random() < 0.6) k.jump = true
        m.jumpCd = 22
        break
      }
    }
  }

  // Kick: one-step press, released next step, so it is a crisp tap and never a stuck charge.
  if (m.kickHeld) m.kickHeld = false
  else if (m.kickCd <= 0) {
    const ahead = (ball.x - me.x) * dir
    const low = ball.y > hy + 4
    const volley = !onGround(me) && ball.y > hy - 10
    if (ahead > 4 && ahead < 78 && (low || volley)) {
      if (Math.random() < L.kick) {
        k.kick = true
        m.kickHeld = true
      }
      m.kickCd = 18
    }
  }

  let power = false
  if (me.meter >= METER_MAX && !me.armed) {
    if (m.powerWait < 0) m.powerWait = Math.floor(L.power * (0.5 + Math.random()))
    if (m.powerWait > 0) m.powerWait--
    else {
      const id = charAt(me.ch).power
      const ballNear = Math.abs(ball.x - me.x) < 260
      const ballOwnHalf = (ball.x - W / 2) * dir < 0
      const ok =
        id === 'fire' || id === 'ghost'
          ? ballNear
          : id === 'shield'
            ? ballOwnHalf && Math.sign(ball.vx) === -dir
            : id === 'giant'
              ? ballNear
              : Math.abs(ball.x - rival.x) < 260 || ballOwnHalf
      if (ok) {
        power = true
        m.powerWait = -1
      }
    }
  }
  return { keys: k, power }
}
