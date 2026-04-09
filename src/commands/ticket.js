const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('Manage tickets')
        .addSubcommand(subcommand =>
            subcommand
                .setName('add')
                .setDescription('Add a user to the ticket')
                .addUserOption(option => 
                    option.setName('user')
                        .setDescription('User to add')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('remove')
                .setDescription('Remove a user from the ticket')
                .addUserOption(option => 
                    option.setName('user')
                        .setDescription('User to remove')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('points')
                .setDescription('Check ticket points for a staff member')
                .addUserOption(option => 
                    option.setName('user')
                        .setDescription('Staff member to check')
                        .setRequired(false))),
    
    async execute(interaction, client) {
        const subcommand = interaction.options.getSubcommand();
        const channel = interaction.channel;
        
        // Check if channel is a ticket
        const ticket = client.db.getTicketByChannel(channel.id);
        if (!ticket && subcommand !== 'points') {
            return interaction.reply({ 
                content: '❌ This command can only be used in ticket channels.', 
                ephemeral: true 
            });
        }
        
        if (subcommand === 'add') {
            const user = interaction.options.getUser('user');
            
            await channel.permissionOverwrites.edit(user.id, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true
            });
            
            const embed = new EmbedBuilder()
                .setColor(0x57F287)
                .setDescription(`✅ ${user} has been added to the ticket by ${interaction.user}`);
            
            await interaction.reply({ embeds: [embed] });
        }
        
        if (subcommand === 'remove') {
            const user = interaction.options.getUser('user');
            
            // Prevent removing the ticket creator
            if (user.id === ticket.user_id) {
                return interaction.reply({ 
                    content: '❌ You cannot remove the ticket creator.', 
                    ephemeral: true 
                });
            }
            
            await channel.permissionOverwrites.delete(user.id);
            
            const embed = new EmbedBuilder()
                .setColor(0xED4245)
                .setDescription(`✅ ${user} has been removed from the ticket by ${interaction.user}`);
            
            await interaction.reply({ embeds: [embed] });
        }
        
        if (subcommand === 'points') {
            const user = interaction.options.getUser('user') || interaction.user;
            
            // Check if staff
            const member = await interaction.guild.members.fetch(user.id);
            if (!member.roles.cache.has(process.env.STAFF_ROLE_ID)) {
                return interaction.reply({ 
                    content: '❌ This user is not a staff member.', 
                    ephemeral: true 
                });
            }
            
            const points = client.db.getStaffPoints(user.id);
            
            const embed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setTitle('Staff Ticket Points')
                .setDescription(`${user} has **${points}** ticket point${points !== 1 ? 's' : ''}`)
                .setFooter({ text: 'Points are earned by solving tickets' });
            
            await interaction.reply({ embeds: [embed] });
        }
    }
};