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
        
        // Row 1 - Title button (disabled, just for display)
        const titleButton = new ButtonBuilder()
            .setCustomId('title_display')
            .setLabel('🎫 TICKET SYSTEM')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true);
        
        // Row 2 - General Support
        const generalButton = new ButtonBuilder()
            .setCustomId('create_general_ticket')
            .setLabel('General Support')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('💬');
        
        // Row 3 - Player Report
        const reportButton = new ButtonBuilder()
            .setCustomId('create_report_ticket')
            .setLabel('Player Report')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('⚠️');
        
        // Row 4 - Partnership
        const partnerButton = new ButtonBuilder()
            .setCustomId('create_partner_ticket')
            .setLabel('Partnership Request')
            .setStyle(ButtonStyle.Success)
            .setEmoji('🤝');
        
        // Row 5 - Info button (disabled, shows response time)
        const infoButton = new ButtonBuilder()
            .setCustomId('info_display')
            .setLabel('⏱️ Response within 24h • Tickets are private')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true);
        
        const row1 = new ActionRowBuilder().addComponents(titleButton);
        const row2 = new ActionRowBuilder().addComponents(generalButton);
        const row3 = new ActionRowBuilder().addComponents(reportButton);
        const row4 = new ActionRowBuilder().addComponents(partnerButton);
        const row5 = new ActionRowBuilder().addComponents(infoButton);
        
        await channel.send({
            content: `## 🎫 ${interaction.guild.name} Support\n*Select an option below to create a ticket*`,
            components: [row1, row2, row3, row4, row5]
        });
        
        await interaction.reply({ 
            content: `✅ Ticket panel set up in ${channel}`, 
            ephemeral: true 
        });
    }
};