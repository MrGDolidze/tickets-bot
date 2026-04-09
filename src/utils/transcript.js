const { EmbedBuilder, ChannelType } = require('discord.js');
const fs = require('fs');
const path = require('path');

class TranscriptUtil {
    async generateTranscript(channel, ticket, client) {
        try {
            // Fetch all messages from the channel
            let allMessages = [];
            let lastId;
            
            while (true) {
                const options = { limit: 100 };
                if (lastId) options.before = lastId;
                
                const messages = await channel.messages.fetch(options);
                if (messages.size === 0) break;
                
                allMessages.push(...messages.values());
                lastId = messages.last().id;
            }
            
            // Sort messages chronologically
            allMessages.reverse();
            
            // Generate HTML transcript
            let htmlContent = this.generateHTMLTranscript(allMessages, ticket, channel);
            
            // Save to file temporarily
            const fileName = `transcript-${channel.id}.html`;
            const filePath = path.join(__dirname, '../../transcripts', fileName);
            
            // Ensure transcripts directory exists
            const dir = path.join(__dirname, '../../transcripts');
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            
            fs.writeFileSync(filePath, htmlContent);
            
            // Create transcript channel if needed
            const guild = channel.guild;
            let transcriptCategory = process.env.TRANSCRIPT_CATEGORY_ID;
            
            // Send transcript to logs channel or create new one
            const transcriptEmbed = new EmbedBuilder()
                .setColor(0x5865F2)
                .setTitle(`Ticket Transcript - ${ticket.ticket_type}`)
                .setDescription(`**User:** <@${ticket.user_id}>\n**Claimed by:** ${ticket.claimed_by ? `<@${ticket.claimed_by}>` : 'Unclaimed'}\n**Created:** <t:${Math.floor(new Date(ticket.created_at).getTime() / 1000)}:F>\n**Closed:** <t:${Math.floor(Date.now() / 1000)}:F>`)
                .setTimestamp();
            
            // Find or create transcript channel
            const transcriptChannel = guild.channels.cache.find(c => 
                c.name === 'ticket-transcripts' && c.type === ChannelType.GuildText
            );
            
            if (transcriptChannel) {
                await transcriptChannel.send({
                    embeds: [transcriptEmbed],
                    files: [filePath]
                });
            } else if (transcriptCategory) {
                const newChannel = await guild.channels.create({
                    name: 'ticket-transcripts',
                    type: ChannelType.GuildText,
                    parent: transcriptCategory,
                    permissionOverwrites: [
                        {
                            id: guild.id,
                            deny: ['ViewChannel']
                        },
                        {
                            id: process.env.STAFF_ROLE_ID,
                            allow: ['ViewChannel', 'ReadMessageHistory']
                        }
                    ]
                });
                
                await newChannel.send({
                    embeds: [transcriptEmbed],
                    files: [filePath]
                });
            }
            
            // Clean up file after sending
            setTimeout(() => {
                try {
                    fs.unlinkSync(filePath);
                } catch (error) {
                    console.error('Error deleting transcript file:', error);
                }
            }, 60000);
            
        } catch (error) {
            console.error('Error generating transcript:', error);
        }
    }
    
    generateHTMLTranscript(messages, ticket, channel) {
        const messageHtml = messages.map(msg => {
            const timestamp = new Date(msg.createdTimestamp).toLocaleString();
            const author = msg.author.tag;
            const content = msg.content || '[No text content]';
            const attachments = msg.attachments.size > 0 ? 
                msg.attachments.map(a => `<br><a href="${a.url}">📎 ${a.name}</a>`).join('') : '';
            
            return `
                <div class="message">
                    <span class="timestamp">[${timestamp}]</span>
                    <span class="author">${author}:</span>
                    <span class="content">${this.escapeHtml(content)}${attachments}</span>
                </div>
            `;
        }).join('');
        
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Ticket Transcript - ${channel.name}</title>
                <style>
                    body {
                        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                        background: #36393f;
                        color: #dcddde;
                        padding: 20px;
                        margin: 0;
                    }
                    .header {
                        background: #2f3136;
                        padding: 20px;
                        border-radius: 8px;
                        margin-bottom: 20px;
                        border-left: 4px solid #5865f2;
                    }
                    .header h1 {
                        margin: 0 0 10px 0;
                        color: #fff;
                    }
                    .header p {
                        margin: 5px 0;
                        color: #b9bbbe;
                    }
                    .message {
                        padding: 8px 15px;
                        border-bottom: 1px solid #40444b;
                        font-family: 'Consolas', monospace;
                    }
                    .message:hover {
                        background: #32353b;
                    }
                    .timestamp {
                        color: #72767d;
                        margin-right: 10px;
                        font-size: 12px;
                    }
                    .author {
                        color: #fff;
                        font-weight: 600;
                        margin-right: 10px;
                    }
                    .content {
                        color: #dcddde;
                        word-break: break-word;
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>Ticket Transcript</h1>
                    <p><strong>Channel:</strong> #${channel.name}</p>
                    <p><strong>Ticket Type:</strong> ${ticket.ticket_type}</p>
                    <p><strong>User ID:</strong> ${ticket.user_id}</p>
                    <p><strong>Claimed By:</strong> ${ticket.claimed_by || 'Unclaimed'}</p>
                    <p><strong>Created:</strong> ${new Date(ticket.created_at).toLocaleString()}</p>
                    <p><strong>Closed:</strong> ${new Date().toLocaleString()}</p>
                </div>
                <div class="messages">
                    ${messageHtml}
                </div>
            </body>
            </html>
        `;
    }
    
    escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }
}

module.exports = new TranscriptUtil();