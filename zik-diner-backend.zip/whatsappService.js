// whatsappService.js - UPDATED VERSION (Link Generator Only - No API)
// This works WITHOUT AiSensy, Meta Business Manager, or any paid service.

class WhatsAppService {
    constructor() {
        // No API key needed - we're only generating WhatsApp links
        console.log('✅ WhatsApp Service: Initialized in Link Generator Mode');
    }

    /**
     * Generates a WhatsApp message link for order status updates.
     * @param {string} customerPhone - The customer's phone number (e.g., "09030567436")
     * @param {string} status - The new order status: 'PREPARING', 'READY', or 'COMPLETED'
     * @param {string} orderId - The order ID (e.g., "ZD912462")
     * @returns {Promise<object>} - Returns success with WhatsApp link
     */
    async sendStatusUpdate(customerPhone, status, orderId) {
        // Map statuses to friendly message templates
        const messageTemplates = {
            'PREPARING': `ZIK'S DINER: Your order #${orderId} is now being prepared.`,
            'READY': `ZIK'S DINER: Your order #${orderId} is READY for pickup!`,
            'COMPLETED': `ZIK'S DINER: Thank you! Order #${orderId} is completed.`
        };

        const messageText = messageTemplates[status];
        if (!messageText) {
            console.error(`❌ WhatsApp Service: No message template for status "${status}"`);
            return { 
                success: false, 
                error: 'Invalid status for notification',
                whatsapp_link: null 
            };
        }

        // CRITICAL FIX: Properly format Nigerian phone numbers
        // Remove all non-digit characters first
        let cleanPhone = customerPhone.replace(/\D/g, '');
        
        console.log(`📱 Original cleaned number: ${cleanPhone}`);
        
        // Convert to correct Nigerian WhatsApp format
        if (cleanPhone.startsWith('0')) {
            // Example: 09030567436 -> 2349030567436
            cleanPhone = '234' + cleanPhone.substring(1);
        } else if (cleanPhone.startsWith('234')) {
            // Already in correct format: 2349030567436
            // Do nothing
        } else if (cleanPhone.startsWith('+234')) {
            // Remove the + if present
            cleanPhone = cleanPhone.substring(1);
        } else {
            // Assume it's a Nigerian number without country code
            cleanPhone = '234' + cleanPhone;
        }
        
        const formattedPhone = cleanPhone;
        console.log(`📱 Formatted for WhatsApp: ${formattedPhone}`);
        
        // Validate: Nigerian numbers should be 234 followed by 10 digits
        if (!formattedPhone.match(/^234\d{10}$/)) {
            console.error(`❌ WhatsApp Service: Invalid Nigerian phone format: ${formattedPhone}`);
            console.error(`   Expected: 234 followed by 10 digits (total 13 digits)`);
            console.error(`   Got: ${formattedPhone.length} digits`);
            return { 
                success: false, 
                error: `Invalid phone format. Expected 13 digits (234XXXXXXXXXX), got ${formattedPhone}`,
                whatsapp_link: null 
            };
        }

        // Create the WhatsApp wa.me link (works with WhatsApp Desktop)
        const encodedMessage = encodeURIComponent(messageText);
        const whatsappLink = `https://wa.me/${formattedPhone}?text=${encodedMessage}`;
        
        console.log(`✅ WhatsApp Service: Generated "${status}" link for ${formattedPhone}, Order: ${orderId}`);
        
        // Return success with the clickable link
        return { 
            success: true, 
            message: 'WhatsApp link generated successfully',
            whatsapp_link: whatsappLink,
            formatted_phone: formattedPhone,
            preview_message: messageText
        };
    }
}

// Export the class
module.exports = WhatsAppService;