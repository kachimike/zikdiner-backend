// server.js - COMPLETE VERSION WITH wa.me LINKS RESTORED
const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');

// ==================== WhatsApp Business API Integration ====================
const WhatsAppService = require('./whatsappService.js');

const app = express();
const PORT = process.env.PORT || 3000;

// JWT Configuration
const JWT_SECRET = 'zik-diner-secret-key-change-this-in-production';
const TOKEN_EXPIRY = '30d'; // 30 days token

// Middleware
app.use(cors({
    origin: ['http://localhost:5500', 'http://127.0.0.1:5500', 'http://localhost:3000'],
    credentials: true
}));
app.use(express.json());

// ==================== SERVICE INITIALIZATION ====================
// Initialize WhatsApp Service (use placeholder API key for now)
// Replace 'YOUR_API_KEY_PLACEHOLDER' with process.env.WHATSAPP_API_KEY when you have credentials
const whatsappService = new WhatsAppService('YOUR_API_KEY_PLACEHOLDER');

// Initialize SQLite Database
const db = new sqlite3.Database('./zikdiner.db', (err) => {
    if (err) {
        console.error('❌ Error connecting to database:', err);
    } else {
        console.log('✅ Connected to SQLite database');
        initializeDatabase();
    }
});

// Initialize database tables
function initializeDatabase() {
    // Create orders table
    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT UNIQUE NOT NULL,
        customer_name TEXT NOT NULL,
        phone_number TEXT NOT NULL,
        email TEXT,
        address TEXT NOT NULL,
        delivery_option TEXT NOT NULL,
        items TEXT NOT NULL,
        total_amount REAL NOT NULL,
        payment_method TEXT NOT NULL,
        payment_status TEXT DEFAULT 'UNPAID',
        order_status TEXT DEFAULT 'NEW',
        special_instructions TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
        if (err) console.error('❌ Error creating orders table:', err);
        else console.log('✅ Orders table ready');
    });

    // Create admin table
    db.run(`CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
        if (err) console.error('❌ Error creating admins table:', err);
        else {
            console.log('✅ Admins table ready');
            createDefaultAdmin();
        }
    });
}

// Create default admin (username: admin, password: admin123)
function createDefaultAdmin() {
    const defaultAdmin = {
        username: 'admin',
        password: 'admin123'
    };

    db.get('SELECT * FROM admins WHERE username = ?', [defaultAdmin.username], (err, row) => {
        if (err) {
            console.error('❌ Error checking admin:', err);
            return;
        }
        
        if (!row) {
            bcrypt.hash(defaultAdmin.password, 10, (err, hash) => {
                if (err) {
                    console.error('❌ Error hashing password:', err);
                    return;
                }
                
                db.run('INSERT INTO admins (username, password_hash) VALUES (?, ?)', 
                    [defaultAdmin.username, hash], 
                    (err) => {
                        if (err) console.error('❌ Error creating admin:', err);
                        else console.log('✅ Default admin created (username: admin, password: admin123)');
                    }
                );
            });
        } else {
            console.log('✅ Admin account already exists');
        }
    });
}

// ==================== EMAIL CONFIGURATION ====================
const GMAIL_USER = 'techxtreme001@gmail.com';
const GMAIL_APP_PASSWORD = 'uyaz wqqr sfli tkgo';
const KITCHEN_EMAIL = 'ziksdiner@gmail.com'; // CHANGED: Now sends to Zik's Diner email

// Format order details for email
function formatOrderEmail(order) {
    try {
        const items = JSON.parse(order.items);
        let itemsText = items.map(item => 
            `  • ${item.name} x${item.quantity} = ₦${(item.price * item.quantity).toLocaleString()}`
        ).join('\n');
        
        const deliveryFee = 1500;
        const total = order.total_amount + deliveryFee;

        return `
📦 NEW ORDER - ZIK'S DINER
==========================
Order ID: ${order.order_id}
Customer: ${order.customer_name}
Phone: ${order.phone_number}
Email: ${order.email || 'N/A'}
---
📋 ITEMS:
${itemsText}
---
💰 TOTAL:
Subtotal: ₦${order.total_amount.toLocaleString()}
Delivery: ₦${deliveryFee.toLocaleString()}
TOTAL DUE: ₦${total.toLocaleString()}
---
🚚 DELIVERY:
Option: ${order.delivery_option}
Address: ${order.address}
---
💳 PAYMENT:
Method: ${order.payment_method}
Status: ${order.payment_status}
---
📝 NOTES:
${order.special_instructions || 'No special instructions'}
---
⏰ ORDER TIME: ${new Date(order.created_at).toLocaleString()}
`;
    } catch (error) {
        console.error('Error formatting email:', error);
        return `New order from ${order.customer_name} - Order ID: ${order.order_id}`;
    }
}

// Send email to kitchen
async function sendOrderEmail(order) {
    try {
        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: GMAIL_USER,
                pass: GMAIL_APP_PASSWORD
            }
        });

        const mailOptions = {
            from: `"Zik's Diner Orders" <${GMAIL_USER}>`,
            to: KITCHEN_EMAIL,
            subject: `[ZIK'S DINER] New Order - ${order.order_id}`,
            text: formatOrderEmail(order)
        };

        await transporter.sendMail(mailOptions);
        console.log(`✅ Email sent to ${KITCHEN_EMAIL} for order: ${order.order_id}`);
        return true;
    } catch (error) {
        console.error('❌ Failed to send email:', error);
        return false;
    }
}

// ==================== AUTHENTICATION MIDDLEWARE ====================
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    jwt.verify(token, JWT_SECRET, (err, admin) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token.' });
        }
        req.admin = admin;
        next();
    });
}

// ==================== API ENDPOINTS ====================

// 1. Health check
app.get('/', (req, res) => {
    res.json({ 
        status: 'online', 
        message: 'Zik\'s Diner Backend Server',
        version: '3.3',
        features: {
            whatsapp_links: 'wa.me format (requires contacts)',
            email_recipient: 'ziksdiner@gmail.com',
            database: 'SQLite',
            auth: 'JWT'
        },
        endpoints: {
            health: '/health',
            order: '/api/orders (POST)',
            admin: {
                login: '/api/admin/login (POST)',
                orders: '/api/orders (GET)',
                stats: '/api/admin/stats (GET)',
                verify: '/api/admin/verify (GET)'
            }
        }
    });
});

app.get('/health', (req, res) => {
    res.json({ 
        status: 'healthy',
        timestamp: new Date().toISOString(),
        database: 'SQLite connected',
        whatsapp_links: 'wa.me format active'
    });
});

// 2. CREATE ORDER (Public endpoint - for customers)
app.post('/api/orders', async (req, res) => {
    try {
        console.log('📦 Received new order request');
        
        const orderData = req.body;
        const orderId = 'ZD' + Date.now().toString().slice(-6);
        
        // Validate required fields
        if (!orderData.firstName || !orderData.phone || !orderData.address || !orderData.items) {
            return res.status(400).json({ 
                error: 'Missing required fields: firstName, phone, address, or items' 
            });
        }

        const order = {
            order_id: orderId,
            customer_name: orderData.firstName,
            phone_number: orderData.phone,
            email: orderData.email || '',
            address: orderData.address,
            delivery_option: orderData.deliveryOption || 'pickup',
            items: JSON.stringify(orderData.items),
            total_amount: orderData.total || 0,
            payment_method: orderData.paymentMethod || 'cash',
            payment_status: (orderData.paymentMethod === 'cash' || !orderData.paymentMethod) ? 'UNPAID' : 'PAID',
            order_status: 'NEW',
            special_instructions: orderData.instructions || ''
        };

        // Save to database
        db.run(
            `INSERT INTO orders (
                order_id, customer_name, phone_number, email, address, 
                delivery_option, items, total_amount, payment_method, 
                payment_status, order_status, special_instructions
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                order.order_id, order.customer_name, order.phone_number, order.email,
                order.address, order.delivery_option, order.items, order.total_amount,
                order.payment_method, order.payment_status, order.order_status,
                order.special_instructions
            ],
            function(err) {
                if (err) {
                    console.error('❌ Database error:', err);
                    return res.status(500).json({ 
                        error: 'Failed to save order to database',
                        details: err.message 
                    });
                }

                const savedOrder = { 
                    id: this.lastID, 
                    ...order,
                    created_at: new Date().toISOString()
                };

                // Send email notification (async - don't wait for it)
                sendOrderEmail(savedOrder);

                // Generate WhatsApp link for admin notification - wa.me FORMAT
                const whatsappMessage = `ZIK'S DINER - New Order: ${order.customer_name}\nPhone: ${order.phone_number}\nOrder ID: ${order.order_id}\nTotal: ₦${(order.total_amount + 1500).toLocaleString()}\nItems: ${orderData.items.length} item(s)\nAddress: ${order.address}`;
                const encodedMessage = encodeURIComponent(whatsappMessage);
                // RESTORED: wa.me format that works with WhatsApp Desktop
                const whatsappLink = `https://wa.me/2348104370596?text=${encodedMessage}`;

                // Send success response
                res.json({
                    success: true,
                    message: 'Order placed successfully!',
                    order: {
                        id: savedOrder.id,
                        order_id: savedOrder.order_id,
                        customer_name: savedOrder.customer_name,
                        total: savedOrder.total_amount,
                        status: savedOrder.order_status
                    },
                    whatsapp_link: whatsappLink,
                    note: 'The kitchen has been notified. You will receive a confirmation call.'
                });

                console.log(`✅ Order saved: ${order.order_id} for ${order.customer_name}`);
            }
        );
    } catch (error) {
        console.error('❌ Order creation error:', error);
        res.status(500).json({ 
            error: 'Server error processing order',
            message: 'Please try again or call 0915 522 2222 to place your order directly.'
        });
    }
});

// 3. ADMIN LOGIN
app.post('/api/admin/login', async (req, res) => {
    const { username, password } = req.body;

    try {
        db.get('SELECT * FROM admins WHERE username = ?', [username], async (err, admin) => {
            if (err) {
                console.error('Database error:', err);
                return res.status(500).json({ error: 'Database error' });
            }
            
            if (!admin) {
                return res.status(401).json({ error: 'Invalid credentials' });
            }

            const validPassword = await bcrypt.compare(password, admin.password_hash);
            if (!validPassword) {
                return res.status(401).json({ error: 'Invalid credentials' });
            }

            // Generate JWT token (valid for 30 days)
            const token = jwt.sign(
                { id: admin.id, username: admin.username },
                JWT_SECRET,
                { expiresIn: TOKEN_EXPIRY }
            );

            res.json({
                success: true,
                message: 'Login successful',
                token,
                admin: { id: admin.id, username: admin.username }
            });
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// 4. GET ALL ORDERS (Protected - Admin only)
app.get('/api/orders', authenticateToken, (req, res) => {
    db.all('SELECT * FROM orders ORDER BY created_at DESC', (err, orders) => {
        if (err) {
            console.error('Error fetching orders:', err);
            return res.status(500).json({ error: 'Failed to fetch orders' });
        }
        
        // Parse items JSON for each order
        orders.forEach(order => {
            try {
                order.items = JSON.parse(order.items);
            } catch (e) {
                order.items = [];
            }
        });
        
        res.json({ success: true, orders });
    });
});

// 5. UPDATE ORDER STATUS (Protected - Admin only) - UPDATED WITH wa.me FORMAT
app.patch('/api/orders/:id/status', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    
    const validStatuses = ['NEW', 'PREPARING', 'READY', 'COMPLETED'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
    }

    db.run(
        'UPDATE orders SET order_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [status, id],
        async function(err) {
            if (err) {
                console.error('Error updating order:', err);
                return res.status(500).json({ error: 'Failed to update order' });
            }

            if (this.changes === 0) {
                return res.status(404).json({ error: 'Order not found' });
            }

            // Get order details for WhatsApp notification
            db.get('SELECT * FROM orders WHERE id = ?', [id], async (err, order) => {
                if (err) {
                    return res.json({ 
                        success: true, 
                        message: 'Order status updated' 
                    });
                }

                // Send WhatsApp notification via Business API (or placeholder)
                const whatsappResult = await whatsappService.sendStatusUpdate(
                    order.phone_number, 
                    status, 
                    order.order_id
                );

                // ALSO generate a direct clickable link for the admin dashboard - wa.me FORMAT
                const statusMessages = {
                    'PREPARING': 'ZIK\'S DINER: Your order is now being prepared',
                    'READY': 'ZIK\'S DINER: Your order is ready for pickup',
                    'COMPLETED': 'ZIK\'S DINER: Thank you, your order is completed'
                };

                let whatsappLink = null;
                if (statusMessages[status]) {
                    const whatsappMessage = `${statusMessages[status]} - Order ID: ${order.order_id}`;
                    const encodedMessage = encodeURIComponent(whatsappMessage);
                    // RESTORED: wa.me format that works with WhatsApp Desktop
                    whatsappLink = `https://wa.me/${order.phone_number.replace(/\D/g, '')}?text=${encodedMessage}`;
                }

                // Prepare response message
                let responseMessage = 'Order status updated';
                if (whatsappResult.success) {
                    responseMessage += ' & customer notified via WhatsApp.';
                } else {
                    console.log(`Order updated but WhatsApp API failed: ${whatsappResult.error}`);
                    responseMessage += ', but automatic WhatsApp failed. Use link below.';
                }

                res.json({
                    success: true,
                    message: responseMessage,
                    whatsapp_link: whatsappLink, // wa.me link (requires contact)
                    // Include the API result for debugging (optional)
                    whatsapp_api_result: whatsappResult
                });
            });
        }
    );
});

// 6. GET ORDER BY ID (Protected)
app.get('/api/orders/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    
    db.get('SELECT * FROM orders WHERE id = ?', [id], (err, order) => {
        if (err) {
            console.error('Error fetching order:', err);
            return res.status(500).json({ error: 'Failed to fetch order' });
        }
        
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }
        
        try {
            order.items = JSON.parse(order.items);
        } catch (e) {
            order.items = [];
        }
        
        res.json({ success: true, order });
    });
});

// 7. VERIFY TOKEN (For frontend auth check)
app.get('/api/admin/verify', authenticateToken, (req, res) => {
    res.json({
        success: true,
        admin: {
            id: req.admin.id,
            username: req.admin.username
        }
    });
});

// 8. GET ORDER STATISTICS (Protected)
app.get('/api/admin/stats', authenticateToken, (req, res) => {
    db.all(`
        SELECT 
            order_status,
            COUNT(*) as count,
            SUM(total_amount) as total_amount
        FROM orders 
        GROUP BY order_status
    `, (err, stats) => {
        if (err) {
            console.error('Error fetching stats:', err);
            return res.status(500).json({ error: 'Failed to fetch statistics' });
        }
        
        const result = {
            new: 0,
            preparing: 0,
            ready: 0,
            completed: 0,
            total_revenue: 0
        };
        
        stats.forEach(stat => {
            const status = stat.order_status.toLowerCase();
            result[status] = stat.count;
            result.total_revenue += stat.total_amount || 0;
        });
        
        res.json({ success: true, stats: result });
    });
});

// 9. TEST ENDPOINT - For debugging
app.post('/api/test-order', (req, res) => {
    const testOrder = {
        firstName: 'Test Customer',
        phone: '09155222222',
        email: 'test@email.com',
        address: 'Test Address',
        deliveryOption: 'delivery',
        paymentMethod: 'cash',
        instructions: 'Test order',
        items: [
            { id: 1, name: 'Test Burger', price: 5000, quantity: 2 }
        ],
        total: 10000
    };

    res.json({
        success: true,
        message: 'Test endpoint working',
        testData: testOrder,
        whatsapp_link: 'https://wa.me/2348104370596?text=ZIK%27S%20DINER%20-%20Test%20Order'
    });
});

// Start server
app.listen(PORT, () => {
    console.log('============================================');
    console.log('🚀 ZIK\'S DINER BACKEND SERVER v3.3');
    console.log('============================================');
    console.log(`📡 Server URL: http://localhost:${PORT}`);
    console.log(`🏥 Health check: http://localhost:${PORT}/health`);
    console.log(`📦 Customer order: POST http://localhost:${PORT}/api/orders`);
    console.log(`👑 Admin dashboard: http://localhost:${PORT}/admin-login.html`);
    console.log('✅ Database: zikdiner.db (SQLite)');
    console.log('🔐 Admin login: username=admin, password=admin123');
    console.log('📧 Email recipient: ziksdiner@gmail.com (order notifications)');
    console.log('📱 WhatsApp Links: wa.me format (works with Desktop app)');
    console.log('⚠️  NOTE: Customer must be in contacts for wa.me links');
    console.log('============================================');
    console.log('\n📋 Available Endpoints:');
    console.log('  POST /api/orders           - Create new order');
    console.log('  POST /api/admin/login      - Admin login');
    console.log('  GET  /api/orders           - Get all orders (admin)');
    console.log('  PATCH /api/orders/:id/status - Update order status + WhatsApp LINK (admin)');
    console.log('  GET  /api/admin/stats      - Get order statistics (admin)');
    console.log('  GET  /api/admin/verify     - Verify admin token');
    console.log('============================================');
    console.log('\n✅ CHANGES MADE:');
    console.log('   • RESTORED wa.me WhatsApp link format');
    console.log('   • Works with WhatsApp Desktop app');
    console.log('   • Email notifications go to: ziksdiner@gmail.com');
    console.log('⚠️  LIMITATION: Customer number must be in admin\'s contacts');
    console.log('============================================');
});