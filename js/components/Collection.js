import { Card } from './Card.js';

export class CardCollection {
    constructor(containerId, projects = []) {
        this.containerId = containerId;
        this.container = document.getElementById(containerId);
        this.projects = projects;
        this.cards = [];
        this.filteredProjects = [...projects];
    }
    
    render() {
        // Clear the container
        this.container.innerHTML = '';
        this.cards = [];
        
        // Create and render cards for each filtered project
        this.filteredProjects.forEach(project => {
            const card = new Card(project);
            card.render(this.container);
            this.cards.push(card);
        });
        
        // Show message if no cards
        if (this.filteredProjects.length === 0) {
            const message = document.createElement('div');
            message.classList.add('no-results');
            message.textContent = 'No projects found matching your criteria.';
            this.container.appendChild(message);
        }
    }
    
    filterProjects(filterFunction) {
        this.filteredProjects = this.projects.filter(filterFunction);
        this.render();
    }
    
    sortProjects(sortFunction) {
        this.filteredProjects.sort(sortFunction);
        this.render();
    }
    
    addProject(project) {
        this.projects.push(project);
        this.filteredProjects.push(project);
        
        const card = new Card(project);
        card.render(this.container);
        this.cards.push(card);
    }
    
    removeProject(projectId) {
        const index = this.projects.findIndex(project => project.id === projectId);
        
        if (index !== -1) {
            this.projects.splice(index, 1);
            
            // Remove from filtered projects as well
            const filteredIndex = this.filteredProjects.findIndex(project => project.id === projectId);
            if (filteredIndex !== -1) {
                this.filteredProjects.splice(filteredIndex, 1);
            }
            
            // Remove the card element
            const cardIndex = this.cards.findIndex(card => card.project.id === projectId);
            if (cardIndex !== -1) {
                this.cards[cardIndex].remove();
                this.cards.splice(cardIndex, 1);
            }
        }
    }
    
    getProjects() {
        return this.projects;
    }
    
    getFilteredProjects() {
        return this.filteredProjects;
    }
}

