// The screenshot scenes behind ?shot=start|play|action|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (the paddle chases the lowest ball), so the
// frame is what a short game really looks like and the same seed always
// gives the same frame. The end scene's pilot is slow and short-sighted, so
// it loses its lives the way a hurried player does.
import { EVENT_OVER, EVENT_WAVE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { STEP } from './config.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 9;
const ACTION_SECONDS = 18;
const END_LIMIT_SECONDS = 120;

/** Steer the paddle toward the lowest ball, at a capped speed. */
function autopilotControl(world, speed) {
  return { dir: 0, mouseX: null, fire: true, auto: true, autoSpeed: speed };
}

/**
 * Set `world` to the named scene (start, play, action or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'action' && name !== 'end') {
    // Title: the demo ball bounces behind the title panel for a few seconds.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { dir: 0, mouseX: null, fire: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // Every play scene starts with a launched ball.
  world.launchBall(state.balls[0]);
  if (name === 'action') {
    // Action: multi-ball and a laser in flight, mid-rally.
    world.grantPower('M');
    world.grantPower('L');
  }
  const seconds = name === 'end' ? END_LIMIT_SECONDS : name === 'action' ? ACTION_SECONDS : PLAY_SECONDS;
  const speed = name === 'end' ? 170 : 620;
  let over = false;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const events = world.step(STEP, autopilotControl(world, speed), false);
    if (events & EVENT_OVER) {
      over = true;
      break;
    }
    // The play scene stops once the wall is visibly broken but the rally
    // is still going; the action scene runs its full length.
    if (name === 'play' && state.score >= 300 && state.balls.length > 0) break;
    if (name === 'action' && (events & EVENT_WAVE)) break;
  }
  if (name === 'end' && !over) {
    // The slow pilot survived: force the end state it was heading for.
    state.lives = 0;
  }
  if (name === 'end') return { screen: SCREEN_OVER, best: state.score };
  return { screen: SCREEN_PLAY, best: state.score };
}
