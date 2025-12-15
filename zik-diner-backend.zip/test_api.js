const axios = require('axios');

async function testLoyverse() {
  try {
    const response = await axios.post('https://api.loyverse.com/v1/receipts', {
      receipt_number: `TEST-${Date.now()}`,
      total_money: 2098, // $20.98
      line_items: [
        {
          item_id: "326544199", // Classic Beef Burger
          quantity: 1,
          price: 1299,
          name: "Classic Beef Burger"
        },
        {
          item_id: "326545596", // French Fries
          quantity: 1,
          price: 799,
          name: "French Fries"
        }
      ],
      note: "API Test Order from Zik's Diner"
    }, {
      headers: {
        'Authorization': 'Bearer cfee03b1a12543509e333a43de3e1a5a',
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ Loyverse API Success!');
    console.log('Order ID:', response.data.id);
    console.log('Receipt:', response.data.receipt_number);
    console.log('Total: $' + (response.data.total_money/100).toFixed(2));
    
  } catch (error) {
    console.error('❌ Loyverse API Error:');
    console.error('Status:', error.response?.status);
    console.error('Response:', error.response?.data);
    console.error('Message:', error.message);
  }
}

testLoyverse();