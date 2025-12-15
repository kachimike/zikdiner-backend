// order_bridge.js - Zik's Diner Email-to-Loyverse Middleware
require('dotenv').config();
const Imap = require('imap');
const { simpleParser } = require('mailparser');
const axios = require('axios');
const fs = require('fs');

console.log('🚀 Zik\'s Diner Order Bridge Starting...');
console.log('📧 Email:', process.env.EMAIL_USER);
console.log('🔐 Loyverse Token: ', process.env.LOYVERSE_TOKEN ? '***SET***' : 'MISSING!');

class OrderBridge {
  constructor() {
    // Configuration from .env file
    this.loyverseToken = process.env.LOYVERSE_TOKEN;
    this.apiBaseUrl = 'https://api.loyverse.com/v1/receipts';
    
    // Email configuration
    this.imapConfig = {
      user: process.env.EMAIL_USER,
      password: process.env.EMAIL_PASSWORD,
      host: 'imap.gmail.com',
      port: 993,
      tls: true,
      tlsOptions: { rejectUnauthorized: false }
    };
    
    // Your Loyverse ITEM IDs - CRITICAL: You must get these!
    // Your Loyverse ITEM IDs - UPDATED WITH ZIK'S MENU
this.itemMap = {
  'Asun Rice': '326545900',
  'Asun Shawarma': '326544118',
  'Avocado Salad': '326544551',
  'Baileys Milkshake': '326677798',
  'BBQ Chicken Salad': '326544586',
  'BBQ Wings': '326546169',
  'Beef Shawarma': '326544062',
  'Beef Tacos': '326543572',
  'Boneless Chicken Tomato Pasta': '326545093',
  'Buffalo Wings': '326546206',
  'Chicken Shawarma': '326544016',
  'Chicken Fried': '326545933',
  'Chicken Sandwich': '326543366',
  'Chicken Tacos': '326543611',
  'Classic Beef Burger': '326544199',
  'Club Sandwich': '326543447',
  'Coleslaw': '326544443',
  'Crispy Chicken Burger': '326544272',
  'Crispy Fried Drumsticks': '326546352',
  'Crispy Fried Wings': '326546042',
  'Extra Dip': '326676549',
  'French Fries': '326545596',
  'Fries (Yam / Plantain)': '326545512',
  'Grilled Butter Corn of the Cob': '326545562',
  'Grilled Cheese Burger': '326544318',
  'Grilled Cheese Hotdog': '326543943',
  'Grilled Prawns': '326546610',
  'Grilled Turkey': '326546584',
  'Honey Glazed Wings': '326546243',
  'Ham & Cheese Sandwich': '326543410',
  'Liver (on the grill)': '326546485',
  'Loaded Fries': '326545636',
  'Mixed meat Shawarma': '326544093',
  'Native Rice': '326545851',
  'Native Spaghetti': '326544968',
  'Pasta Salad': '326544521',
  'Pepper Sauce': '326676441',
  'Peppered Beef': '326546294',
  'Peppered Chicken': '326546312',
  'Peppered Prawns': '326546423',
  'Peppered Turkey': '326546399',
  'Peppered Wings': '326546072',
  'Regular Hotdogs': '326543854',
  'Smoked Boneless Asun': '326546556',
  'Smokey Jollof': '326545818',
  'Spicy Beef Suya': '326546523',
  'Vegetable Sandwich': '326543316',
  'Turkey Stir Fry Pasta': '326545128',
  'Vegetable Stir Fry': '326544943',
  'Vegetable Stir Fry Noodles': '326544751',
  'Zik style Suya Pasta': '326545030',
  'Zik\'s Shrimp Ceasar Salad': '326544642'
};
    
    // State tracking
    this.processedOrders = new Set();
    this.checkInterval = 30000; // 30 seconds
  }

  // Connect to email and check for new orders
  async checkEmails() {
    console.log('🔍 Checking for new order emails...');
    
    return new Promise((resolve, reject) => {
      const imap = new Imap(this.imapConfig);
      
      imap.once('ready', () => {
        imap.openBox('INBOX', false, (err, box) => {
          if (err) {
            console.error('❌ Error opening inbox:', err.message);
            imap.end();
            reject(err);
            return;
          }
          
          // Search for UNSEEN emails with "Order" in subject
          imap.search(['UNSEEN', ['SUBJECT', 'Order']], (err, results) => {
            if (err) {
              console.error('❌ Error searching emails:', err.message);
              imap.end();
              reject(err);
              return;
            }
            
            if (!results || results.length === 0) {
              console.log('📭 No new orders found.');
              imap.end();
              resolve([]);
              return;
            }
            
            console.log(`📨 Found ${results.length} new order(s)`);
            
            const fetch = imap.fetch(results, { bodies: '' });
            const ordersToProcess = [];
            
            fetch.on('message', (msg, seqno) => {
              let emailContent = '';
              
              msg.on('body', (stream) => {
                stream.on('data', (chunk) => {
                  emailContent += chunk.toString('utf8');
                });
              });
              
              msg.once('end', async () => {
                try {
                  const parsedEmail = await simpleParser(emailContent);
                  const orderId = parsedEmail.messageId || seqno;
                  
                  // Skip if already processed
                  if (this.processedOrders.has(orderId)) {
                    console.log(`⏭️ Order ${seqno} already processed, skipping`);
                    return;
                  }
                  
                  console.log(`📝 Processing order ${seqno}: ${parsedEmail.subject}`);
                  
                  // Parse the email into Loyverse format
                  const orderData = this.parseEmailToOrder(parsedEmail, seqno);
                  
                  if (orderData) {
                    ordersToProcess.push({
                      orderId: orderId,
                      data: orderData,
                      seqno: seqno
                    });
                  }
                  
                } catch (error) {
                  console.error(`❌ Error parsing email ${seqno}:`, error.message);
                }
              });
            });
            
            fetch.once('end', () => {
              imap.end();
              console.log(`✅ Email fetch complete. ${ordersToProcess.length} orders to process`);
              resolve(ordersToProcess);
            });
            
            fetch.once('error', (err) => {
              console.error('❌ Fetch error:', err.message);
              imap.end();
              reject(err);
            });
          });
        });
      });
      
      imap.once('error', (err) => {
        console.error('❌ IMAP connection error:', err.message);
        reject(err);
      });
      
      imap.connect();
    });
  }

  // Parse email content into Loyverse API format
  parseEmailToOrder(email, orderNumber) {
    try {
      // Extract order number from subject
      const orderNum = `WEB-${Date.now()}-${orderNumber}`;
      
      // TEMPORARY: Create a test order structure
      // YOU MUST REPLACE THIS WITH ACTUAL PARSING OF YOUR EMAIL FORMAT
      const testOrder = {
        receipt_number: orderNum,
        total_money: 2599, // $25.99 in cents
        line_items: [
          {
            item_id: this.itemMap['Cheeseburger'] || 'TEST_ITEM_1',
            quantity: 1,
            price: 1299, // $12.99 in cents
            name: "Cheeseburger"
          },
          {
            item_id: this.itemMap['Fries'] || 'TEST_ITEM_2',
            quantity: 1,
            price: 799, // $7.99 in cents
            name: "Fries"
          }
        ],
        note: `Online Order #${orderNumber} - ${email.subject || ''}`
      };
      
      console.log(`📦 Parsed order ${orderNum}: $${testOrder.total_money/100}`);
      return testOrder;
      
    } catch (error) {
      console.error('❌ Error parsing order:', error.message);
      return null;
    }
  }

  // Send order to Loyverse API
  async sendToLoyverse(orderData) {
    try {
      console.log(`📤 Sending to Loyverse: ${orderData.receipt_number}`);
      
      const response = await axios.post(this.apiBaseUrl, orderData, {
        headers: {
          'Authorization': `Bearer ${this.loyverseToken}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        timeout: 10000 // 10 second timeout
      });
      
      console.log(`✅ Order sent successfully! Loyverse ID: ${response.data.id || 'N/A'}`);
      console.log(`   Receipt: ${response.data.receipt_number || 'N/A'}`);
      console.log(`   Total: $${(response.data.total_money/100).toFixed(2)}`);
      
      return {
        success: true,
        data: response.data
      };
      
    } catch (error) {
      console.error('❌ Loyverse API Error:', error.message);
      
      if (error.response) {
        console.error(`   Status: ${error.response.status}`);
        console.error(`   Response:`, JSON.stringify(error.response.data, null, 2));
      }
      
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Main processing loop
  async processOrders() {
    try {
      const orders = await this.checkEmails();
      
      for (const order of orders) {
        console.log(`\n--- Processing Order ${order.seqno} ---`);
        
        const result = await this.sendToLoyverse(order.data);
        
        if (result.success) {
          this.processedOrders.add(order.orderId);
          console.log(`✅ Successfully processed order ${order.seqno}`);
        } else {
          console.log(`❌ Failed to process order ${order.seqno}`);
        }
      }
      
      if (orders.length === 0) {
        console.log('😴 No orders to process, waiting...');
      }
      
    } catch (error) {
      console.error('❌ Error in main process:', error.message);
    }
  }

  // Start the bridge
  start() {
    console.log('\n========================================');
    console.log('🏪 ZIK\'S DINER ORDER BRIDGE ACTIVE');
    console.log('📡 Checking emails every 30 seconds');
    console.log('🛑 Press Ctrl+C to stop');
    console.log('========================================\n');
    
    // Run immediately, then every 30 seconds
    this.processOrders();
    setInterval(() => this.processOrders(), this.checkInterval);
  }
}

// Start the application
const bridge = new OrderBridge();

// Validate configuration
if (!bridge.loyverseToken) {
  console.error('❌ CRITICAL ERROR: Loyverse token not found in .env file!');
  console.error('   Make sure LOYVERSE_TOKEN=cfee03b1a12543509e333a43de3e1a5a is in your .env file');
  process.exit(1);
}

if (!bridge.imapConfig.user || !bridge.imapConfig.password) {
  console.error('❌ CRITICAL ERROR: Email credentials not found in .env file!');
  process.exit(1);
}

bridge.start();