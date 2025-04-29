export class Card {
    constructor(project, isGameplayCard = false) {
        this.project = project;
        this.isGameplayCard = isGameplayCard;
        this.element = null;
    }

    createCardElement() {
        // Clone the card template
        const template = document.getElementById('card-template');
        const cardElement = template.content.cloneNode(true).children[0];
        const cardFront = cardElement.querySelector('.card-front'); // Get reference to front face

        // Add class for gameplay cards
        if (this.isGameplayCard) {
            cardElement.classList.add('gameplay-card');
        }

        // Set card data attributes
        cardElement.dataset.category = this.project.category || '';
        cardElement.dataset.tags = this.project.tags ? this.project.tags.join(',') : '';

        // Set card content
        cardFront.querySelector('.card-title').textContent = this.project.title;
        cardFront.querySelector('.card-description').textContent = this.project.description;

        // Set category - ensure we always have a category element for consistent layout
        const categoryElement = cardFront.querySelector('.card-category');
        if (this.project.category) {
            categoryElement.textContent = this.project.category;
            categoryElement.classList.add(`category-${this.project.category}`);
            // Add category class to the card front itself for styling the border image
            cardFront.classList.add(`category-${this.project.category}`);
        } else {
            // Leave empty but maintain the element for layout consistency
            categoryElement.textContent = '';
        }

        // Add tags - ensure tag container is always present
        const tagsContainer = cardFront.querySelector('.card-tags');
        if (this.project.tags && this.project.tags.length) {
            this.project.tags.forEach(tag => {
                const tagElement = document.createElement('span');
                tagElement.classList.add('card-tag', `tag-${tag}`);
                tagElement.textContent = tag;
                tagsContainer.appendChild(tagElement);
            });
        }

        // Set thumbnail if available
        if (this.project.thumbnail) {
            const thumbnail = document.createElement('img');
            thumbnail.src = this.project.thumbnail;
            thumbnail.alt = this.project.title;
            cardFront.querySelector('.card-thumbnail').appendChild(thumbnail);
        }

        // Set view project button link
        const viewButton = cardFront.querySelector('.view-project');
        viewButton.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent card flip if clicking button
            window.location.href = this.project.url || '#';
        });

        // Set game card stats if available
        if (this.project.gameAttributes) {
            cardElement.querySelector('.card-cost').textContent = this.project.gameAttributes.cost;
            cardElement.querySelector('.card-power').textContent = this.project.gameAttributes.power;
            cardElement.querySelector('.card-health').textContent = this.project.gameAttributes.health;
            cardElement.querySelector('.card-ability').textContent = this.project.gameAttributes.ability;

            // Add double-click handler to flip card (only if game attributes exist)
            cardElement.addEventListener('dblclick', () => {
                cardElement.classList.toggle('flipped');
            });
        } else {
             // If no game attributes, hide the back face elements potentially or ensure flipping is disabled
             // For now, double click won't be added, effectively disabling flip for non-game cards
        }

        this.element = cardElement;
        return cardElement;
    }

    render(container) {
        if (!this.element) {
            this.createCardElement();
        }
        container.appendChild(this.element);
    }

    update(newData) {
        // Example update logic - expand as needed
        if (newData.title && this.element) this.element.querySelector('.card-title').textContent = newData.title;
        if (newData.description && this.element) this.element.querySelector('.card-description').textContent = newData.description;
        // Update category, tags, thumbnail etc. would require more complex logic
        // to remove old classes/elements and add new ones.
        this.project = { ...this.project, ...newData }; // Update internal project data
    }

    remove() {
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
    }
}