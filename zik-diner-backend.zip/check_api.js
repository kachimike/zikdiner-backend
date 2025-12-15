const axios = require('axios');
const token = 'cfee03b1a12543509e333a43de3e1a5a';

async function checkAPI() {
  console.log('🔍 Checking Loyverse API access...\n');
  
  // Try to GET available endpoints
  try {
    const response = await axios.get('https://api.loyverse.com/', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log('✅ Base API accessible:', response.data);
  } catch (error) {
    console.log('❌ Base API error:', error.response?.status || error.message);
  }
  
  // Try documentation URL
  try {
    const docs = await axios.get('https://api.loyverse.com/docs');
    console.log('\n📚 Documentation available');
  } catch (error) {
    console.log('\n❌ No documentation at /docs');
  }
  
  // Try v1 root
  try {
    const v1 = await axios.get('https://api.loyverse.com/v1/', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log('\n✅ /v1/ accessible:', Object.keys(v1.data || {}).join(', '));
  } catch (error) {
    console.log('\n❌ /v1/ not accessible:', error.response?.status);
  }
}

checkAPI();