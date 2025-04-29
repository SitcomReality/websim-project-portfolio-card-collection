export class GameCard {
    constructor(project) {
        this.project = project;
        this.id = project.id;
        this.cost = project.gameAttributes.cost;
        this.power = project.gameAttributes.power;
        this.health = project.gameAttributes.health;
        this.maxHealth = project.gameAttributes.health;
        this.ability = project.gameAttributes.ability;
        this.canAttack = false;
    }
    
    takeDamage(amount) {
        this.health -= amount;
        return this.health <= 0;
    }
    
    heal(amount) {
        this.health = Math.min(this.health + amount, this.maxHealth);
    }
    
    buff(powerIncrease, healthIncrease) {
        this.power += powerIncrease;
        this.health += healthIncrease;
        this.maxHealth += healthIncrease;
    }
    
    resetTurn() {
        this.canAttack = true;
    }
    
    attack() {
        this.canAttack = false;
    }
    
    isDestroyed() {
        return this.health <= 0;
    }
    
    clone() {
        const clone = new GameCard(this.project);
        clone.power = this.power;
        clone.health = this.health;
        clone.maxHealth = this.maxHealth;
        clone.canAttack = this.canAttack;
        return clone;
    }
}

