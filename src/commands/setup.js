const { SlashCommandBuilder, ButtonBuilder, ActionRowBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup')
        .setDescription('Set up the ticket system panels')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption(option =>
            option.setName('channel')
                .setDescription('Channel to send the ticket panel to')
                .setRequired(true)),
    
    async execute(interaction, client) {
        const channel = interaction.options.getChannel('channel');
        
        // Container V2 Style - Using Discord's modern button containers
        // No embeds, just clean buttons with proper labels
        
        // Row 1 - Title Button (non-functional, just for show)
        const titleButton = new ButtonBuilder()
            .setCustomId('title_display')
            .setLabel('🎫 SUPPORT CENTER')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true);
        
        // Row 2 - General Support Button
        const generalButton = new ButtonBuilder()
            .setCustomId('create_general_ticket')
            .setLabel('General Support')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('💬');
        
        // Row 3 - Player Report Button
        const reportButton = new ButtonBuilder()
            .setCustomId('create_report_ticket')
            .setLabel('Player Report')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('⚠️');
        
        // Row 4 - Partnership Button
        const partnerButton = new ButtonBuilder()
            .setCustomId('create_partner_ticket')
            .setLabel('Partnership Request')
            .setStyle(ButtonStyle.Success)
            .setEmoji('🤝');
        
        // Row 5 - Info Button (disabled, shows response time)
        const infoButton = new ButtonBuilder()
            .setCustomId('info_display')
            .setLabel('⏱️ Response within 24h • Tickets are private')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true);
        
        // Create rows with one button each for clean container look
        const row1 = new ActionRowBuilder().addComponents(titleButton);
        const row2 = new ActionRowBuilder().addComponents(generalButton);
        const row3 = new ActionRowBuilder().addComponents(reportButton);
        const row4 = new ActionRowBuilder().addComponents(partnerButton);
        const row5 = new ActionRowBuilder().addComponents(infoButton);
        
        // Send the container panel
        await channel.send({
            content: `# 🎫 ${interaction.guild.name} Support\n*Select an option below to create a ticket*`,
            components: [row1, row2, row3, row4, row5]
        });
        
        // Send success message
        await interaction.reply({ 
            content: `✅ Ticket panel has been set up in ${channel}\n\n**Container V2 Style Active**`, 
            ephemeral: true 
        });
    }
};