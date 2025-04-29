export async function fetchUserProjects() {
    try {
        // First try to get the current user
        const user = await window.websim.getUser();
        
        if (!user) {
            console.warn('No user found, returning empty projects array');
            return [];
        }
        
        // Fetch the user's projects
        const response = await fetch(`/api/v1/users/${user.username}/projects?posted=true`);
        
        if (!response.ok) {
            throw new Error(`Failed to fetch projects: ${response.status}`);
        }
        
        const data = await response.json();
        
        // Transform the API response into our project format
        return data.projects.data.map(item => {
            return {
                id: item.project.id,
                title: item.project.title || 'Untitled Project',
                description: item.project.description || 'No description provided',
                url: `/p/${item.project.id}`,
                thumbnail: item.project_revision.current_screenshot_url,
                createdAt: item.project.created_at,
                // Note: API projects don't have categories or tags yet
                category: null,
                tags: []
            };
        });
    } catch (error) {
        console.error('Error fetching user projects:', error);
        return [];
    }
}

