const { Events, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const ticketForms = require('../modals/ticketForms');

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction, client) {
        // Handle slash commands
        if (interaction.isChatInputCommand()) {
            const command = client.commands.get(interaction.commandName);
            
            if (!command) {
                return interaction.reply({ 
                    content: 'This command is not available.', 
                    ephemeral: true 
                });
            }
            
            try {
                await command.execute(interaction, client);
            } catch (error) {
                console.error(`Error executing command ${interaction.commandName}:`, error);
                await interaction.reply({ 
                    content: 'There was an error executing this command.', 
                    ephemeral: true 
                });
            }
        }
        
        // Handle button interactions
        if (interaction.isButton()) {
            const { ticketHandler } = require('../handlers/ticketHandler');
            
            try {
                if (interaction.customId === 'create_general_ticket') {
                    await ticketForms.showGeneralModal(interaction);
                } else if (interaction.customId === 'create_report_ticket') {
                    await ticketForms.showReportModal(interaction);
                } else if (interaction.customId === 'create_partner_ticket') {
                    await ticketForms.showPartnerModal(interaction);
                } else if (interaction.customId === 'claim_ticket') {
                    await ticketHandler.handleClaim(interaction, client);
                } else if (interaction.customId === 'close_ticket') {
                    await ticketHandler.handleClose(interaction, client);
                } else if (interaction.customId === 'problem_solved_yes') {
                    await ticketHandler.handleProblemSolved(interaction, client, true);
                } else if (interaction.customId === 'problem_solved_no') {
                    await ticketHandler.handleProblemSolved(interaction, client, false);
                }
            } catch (error) {
                console.error('Button interaction error:', error);
                await interaction.reply({ 
                    content: 'An error occurred processing your request.', 
                    ephemeral: true 
                });
            }
        }
        
        // Handle modal submissions
        if (interaction.isModalSubmit()) {
            const { ticketHandler } = require('../handlers/ticketHandler');
            
            try {
                if (interaction.customId === 'general_support_modal') {
                    await ticketHandler.createGeneralTicket(interaction, client);
                } else if (interaction.customId === 'player_report_modal') {
                    await ticketHandler.createReportTicket(interaction, client);
                } else if (interaction.customId === 'partnership_request_modal') {
                    await ticketHandler.createPartnerTicket(interaction, client);
                }
            } catch (error) {
                console.error('Modal submission error:', error);
                await interaction.reply({ 
                    content: 'An error occurred creating your ticket.', 
                    ephemeral: true 
                });
            }
        }
    }
};