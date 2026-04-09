const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');

class TicketForms {
    async showGeneralModal(interaction) {
        const modal = new ModalBuilder()
            .setCustomId('general_support_modal')
            .setTitle('💬 General Support');
        
        const problemInput = new TextInputBuilder()
            .setCustomId('problem_description')
            .setLabel('Describe your issue')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Please provide as much detail as possible...')
            .setMinLength(20)
            .setMaxLength(1000)
            .setRequired(true);
        
        const firstRow = new ActionRowBuilder().addComponents(problemInput);
        modal.addComponents(firstRow);
        
        await interaction.showModal(modal);
    }
    
    async showReportModal(interaction) {
        const modal = new ModalBuilder()
            .setCustomId('player_report_modal')
            .setTitle('⚠️ Player Report');
        
        const usernameInput = new TextInputBuilder()
            .setCustomId('minecraft_username')
            .setLabel('Minecraft Username')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Enter the exact username')
            .setMinLength(3)
            .setMaxLength(16)
            .setRequired(true);
        
        const problemInput = new TextInputBuilder()
            .setCustomId('report_description')
            .setLabel('What happened?')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Describe the incident in detail...')
            .setMinLength(20)
            .setMaxLength(1000)
            .setRequired(true);
        
        const proofInput = new TextInputBuilder()
            .setCustomId('proof_available')
            .setLabel('Do you have proof?')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Yes - I have screenshots/videos\nNo - I don\'t have proof\nOr provide links to evidence')
            .setMinLength(2)
            .setMaxLength(500)
            .setRequired(true);
        
        const firstRow = new ActionRowBuilder().addComponents(usernameInput);
        const secondRow = new ActionRowBuilder().addComponents(problemInput);
        const thirdRow = new ActionRowBuilder().addComponents(proofInput);
        
        modal.addComponents(firstRow, secondRow, thirdRow);
        
        await interaction.showModal(modal);
    }
    
    async showPartnerModal(interaction) {
        const modal = new ModalBuilder()
            .setCustomId('partnership_request_modal')
            .setTitle('🤝 Partnership Request');
        
        const membersInput = new TextInputBuilder()
            .setCustomId('active_members')
            .setLabel('Active member count')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('e.g., 150+')
            .setMinLength(1)
            .setMaxLength(20)
            .setRequired(true);
        
        const requirementsInput = new TextInputBuilder()
            .setCustomId('partnership_requirements')
            .setLabel('Your requirements')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('What are you looking for in a partner?')
            .setMinLength(10)
            .setMaxLength(1000)
            .setRequired(true);
        
        const firstRow = new ActionRowBuilder().addComponents(membersInput);
        const secondRow = new ActionRowBuilder().addComponents(requirementsInput);
        
        modal.addComponents(firstRow, secondRow);
        
        await interaction.showModal(modal);
    }
}

module.exports = new TicketForms();