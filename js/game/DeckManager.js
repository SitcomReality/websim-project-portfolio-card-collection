import { GameCard } from './GameCard.js';
import { CONFIG } from '../config/constants.js';

export class DeckManager {

    createDeck(projects) {
        const deck = [];
        const deckSize = CONFIG.GAME.STARTING_DECK_SIZE;
        const availableProjects = [...projects]; // Use filtered projects

        if (availableProjects.length === 0) {
            console.error("No valid projects with categories found to create a deck!");
            return [];
        }

        // Fill the deck, repeating projects if necessary
        while (deck.length < deckSize) {
            const project = availableProjects[deck.length % availableProjects.length];
            // Create a *new* GameCard instance for each card in the deck.
            // The GameCard constructor now assigns a unique instanceId.
            deck.push(new GameCard(project));
        }
        console.log(`Deck created with ${deck.length} cards. First card instanceId: ${deck[0]?.instanceId}`);
        return deck;
    }

    shuffleDeck(deck) {
        console.log("Shuffling deck...");
        // Fisher-Yates shuffle
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
    }

    /**
     * Draws a card from the deck into the hand.
     * @param {GameCard[]} hand - The hand to draw into.
     * @param {GameCard[]} deck - The deck to draw from.
     * @param {GameCard[]} discard - The discard pile.
     * @param {number} maxHandSize - The maximum number of cards allowed in hand.
     * @returns {GameCard | null} The drawn card, or null if no card could be drawn/added.
     */
    drawCard(hand, deck, discard, maxHandSize) {
        if (hand.length >= maxHandSize) {
            // Hand is full, discard the drawn card (if deck not empty)
            if (deck.length > 0) {
                const discardedCard = deck.pop();
                discard.push(discardedCard);
                console.log("Hand full, card discarded.");
                // Add fatigue damage if drawing from empty deck? Maybe later.
                return null; // Indicate no card added to hand
            }
            console.log("Hand full, deck empty.");
            return null; // Hand full, deck empty
        }

        if (deck.length === 0) {
            // Deck empty, maybe shuffle discard pile into deck later? For now, just can't draw.
            console.log("Deck empty, cannot draw.");
            // Fatigue damage could be implemented here.
            return null; // Indicate no card drawn
        }

        const card = deck.pop();
        hand.push(card);
        return card; // Return the drawn card
    }
}