// This file is deprecated.
// Specific effect triggers are handled in abilities.js (onPlay, onDeath, onDamaged, endOfTurn).
// Aura effects are handled in auras.js.
// Complex text parsing logic originally intended for this file has not been implemented
// in favor of more direct trigger functions in abilities.js.

console.warn("js/game/mechanics/effects.js is deprecated and likely unused.");

export function applyCardEffects(card, gameEngine) {
    // This function is no longer the primary way effects are applied.
    // Leaving it empty to avoid breaking imports, but it should ideally be removed
    // along with its imports if confirmed unused.
}