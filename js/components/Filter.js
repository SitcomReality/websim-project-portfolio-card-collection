export class Filter {
    constructor(collection) {
        this.collection = collection;
        this.activeCategory = null;
        this.activeTags = null;
        this.sortMethod = 'popular';
    }
    
    filterByCategory(category) {
        this.activeCategory = category;
        this.applyFilters();
    }
    
    filterByTags(tags) {
        this.activeTags = tags;
        this.applyFilters();
    }
    
    sortBy(method) {
        this.sortMethod = method;
        this.applyFilters();
    }
    
    applyFilters() {
        // Start with all projects
        this.collection.filterProjects(project => {
            // Apply category filter if active
            if (this.activeCategory && project.category !== this.activeCategory) {
                return false;
            }
            
            // Apply tag filter if active
            if (this.activeTags && this.activeTags.length > 0) {
                if (!project.tags) return false;
                
                // Check if project has at least one of the active tags
                const hasTag = this.activeTags.some(tag => project.tags.includes(tag));
                if (!hasTag) return false;
            }
            
            return true;
        });
        
        // Apply sorting after filtering
        this.applySorting();
    }
    
    applySorting() {
        switch (this.sortMethod) {
            case 'popular':
                this.collection.sortProjects((a, b) => {
                    const aPopular = a.tags && a.tags.includes('Popular') ? 1 : 0;
                    const bPopular = b.tags && b.tags.includes('Popular') ? 1 : 0;
                    return bPopular - aPopular;
                });
                break;
                
            case 'recent':
                // Sort by created_at if available, otherwise use a default order
                this.collection.sortProjects((a, b) => {
                    if (a.createdAt && b.createdAt) {
                        return new Date(b.createdAt) - new Date(a.createdAt);
                    }
                    return 0;
                });
                break;
                
            case 'alphabetical':
                this.collection.sortProjects((a, b) => a.title.localeCompare(b.title));
                break;
        }
    }
    
    resetFilters() {
        this.activeCategory = null;
        this.activeTags = null;
        this.sortMethod = 'popular';
        this.applyFilters();
    }
}

