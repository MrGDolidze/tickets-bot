const { REST, Routes } = require('discord.js');

module.exports = {
    name: 'clientReady',
    once: true,
    async execute(client) {
        console.log(`✅ Logged in as ${client.user.tag}!`);
        console.log(`📊 Serving ${client.guilds.cache.size} guilds`);
        
        client.user.setPresence({
            activities: [{ name: 'tickets', type: 3 }],
            status: 'online'
        });

        const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
        
        try {
            console.log('🔄 Registering slash commands...');
            
            const commands = [];
            for (const command of client.commands.values()) {
                commands.push(command.data.toJSON());
            }
            
            await rest.put(
                Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
                { body: commands }
            );
            
            console.log(`✅ Registered ${commands.length} slash commands!`);
        } catch (error) {
            console.error('Error registering commands:', error);
        }

        try {
            const openTickets = await new Promise((resolve, reject) => {
                client.db.db.all(`SELECT * FROM tickets WHERE status = 'open'`, (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows || []);
                });
            });
            
            for (const ticket of openTickets) {
                client.activeTickets.set(ticket.channel_id, {
                    userId: ticket.user_id,
                    type: ticket.ticket_type,
                    claimedBy: ticket.claimed_by
                });
            }
            
            console.log(`📋 Loaded ${client.activeTickets.size} active tickets`);
        } catch (error) {
            console.error('Error loading existing tickets:', error);
            console.log('📋 Loaded 0 active tickets');
        }
    }
};