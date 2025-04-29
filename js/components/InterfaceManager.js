export class InterfaceManager {
    constructor(toggleButtonId) {
        this.toggleButton = document.getElementById(toggleButtonId);
        this.collectionView = document.getElementById('collection-view');
        this.gameplayView = document.getElementById('gameplay-view');
        this.isGameplayExpanded = false;
    }
    
    toggleInterface() {
        this.isGameplayExpanded = !this.isGameplayExpanded;
        
        if (this.isGameplayExpanded) {
            this.collectionView.classList.remove('expanded');
            this.collectionView.classList.add('minimized');
            
            this.gameplayView.classList.remove('minimized');
            this.gameplayView.classList.add('expanded');
            
            this.toggleButton.textContent = 'Show Collection';
        } else {
            this.collectionView.classList.remove('minimized');
            this.collectionView.classList.add('expanded');
            
            this.gameplayView.classList.remove('expanded');
            this.gameplayView.classList.add('minimized');
            
            this.toggleButton.textContent = 'Show Gameplay';
        }
    }
}

