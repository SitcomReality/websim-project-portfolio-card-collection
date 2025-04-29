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
        
        // Add class for gameplay cards
        if (this.isGameplayCard) {
            cardElement.classList.add('gameplay-card');
        }
        
        // Set card data attributes
        cardElement.dataset.category = this.project.category || '';
        cardElement.dataset.tags = this.project.tags ? this.project.tags.join(',') : '';
        
        // Set card content
        cardElement.querySelector('.card-title').textContent = this.project.title;
        cardElement.querySelector('.card-description').textContent = this.project.description;
        
        // Determine card background based on category
        const cardFront = cardElement.querySelector('.card-front');
        let cardBgImage = '/cardbg.png'; // Default background
        if (this.project.category) {
            switch (this.project.category.toLowerCase()) {
                case 'tools':
                    cardBgImage = 'cardbg-blue.png'; // Assuming this asset exists
                    break;
                case 'games':
                    cardBgImage = 'cardbg-orange.png'; // Assuming this asset exists
                    break;
                case 'informational':
                    cardBgImage = 'cardbg-green.png'; // Assuming this asset exists
                    break;
                case 'motley':
                    cardBgImage = 'cardbg-purple.png'; // Assuming this asset exists
                    break;
            }
        }
        // Apply the border image dynamically
        cardFront.style.borderImageSource = `url('${cardBgImage}')`;

        // Set category - ensure we always have a category element for consistent layout
        const categoryElement = cardElement.querySelector('.card-category');
        if (this.project.category) {
            categoryElement.textContent = this.project.category;
            categoryElement.classList.add(`category-${this.project.category}`);
        } else {
            // Leave empty but maintain the element for layout consistency
            categoryElement.textContent = '';
        }
        
        // Add tags - ensure tag container is always present
        const tagsContainer = cardElement.querySelector('.card-tags');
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
            cardElement.querySelector('.card-thumbnail').appendChild(thumbnail);
        }
        
        // Set view project button link
        const viewButton = cardElement.querySelector('.view-project');
        viewButton.addEventListener('click', () => {
            window.location.href = this.project.url || '#';
        });
        
        // Set game card stats if available
        if (this.project.gameAttributes) {
            cardElement.querySelector('.card-cost').textContent = this.project.gameAttributes.cost;
            cardElement.querySelector('.card-power').textContent = this.project.gameAttributes.power;
            cardElement.querySelector('.card-health').textContent = this.project.gameAttributes.health;
            cardElement.querySelector('.card-ability').textContent = this.project.gameAttributes.ability;
            
            // Add click handler to flip card
            cardElement.addEventListener('dblclick', () => {
                cardElement.classList.toggle('flipped');
            });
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
        if (newData.title) this.element.querySelector('.card-title').textContent = newData.title;
        if (newData.description) this.element.querySelector('.card-description').textContent = newData.description;
        
        // Update other properties as needed
    }
    
    remove() {
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
    }
}