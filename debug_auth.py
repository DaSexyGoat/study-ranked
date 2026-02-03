#!/usr/bin/env python3
"""
Simple test to debug authentication issue
"""

import requests
import subprocess
import time

# Backend URL
BACKEND_URL = "https://studymode-analyzer.preview.emergentagent.com/api"

def setup_test_user():
    """Create test user and session directly in MongoDB"""
    print("Setting up test user in MongoDB...")
    
    # Generate unique IDs
    timestamp = str(int(time.time()))
    user_id = f"user_test_{timestamp}"
    session_token = f"test_session_{timestamp}"
    
    # Single MongoDB command to create both user and session
    mongo_cmd = f"""
mongosh --eval "
use('test_database');
db.users.insertOne({{
  user_id: '{user_id}',
  email: 'testuser{timestamp}@studyranked.com',
  name: 'Test User {timestamp}',
  picture: 'https://example.com/avatar.jpg',
  avatar_config: null,
  school_id: null,
  school_name: null,
  total_study_time: 0,
  current_streak: 0,
  longest_streak: 0,
  rank_points: 0,
  current_music: null,
  current_subject: null,
  milestones_achieved: [],
  created_at: new Date()
}});
db.user_sessions.insertOne({{
  user_id: '{user_id}',
  session_token: '{session_token}',
  expires_at: new Date(Date.now() + 7*24*60*60*1000),
  created_at: new Date()
}});
print('Test user and session created successfully');
" --quiet
"""
    
    try:
        result = subprocess.run(mongo_cmd, shell=True, capture_output=True, text=True)
        if result.returncode == 0:
            print(f"✅ Test user created: {user_id}")
            print(f"✅ Session token: {session_token}")
            return user_id, session_token
        else:
            print(f"❌ Failed to create test user: {result.stderr}")
            return None, None
    except Exception as e:
        print(f"❌ Error creating test user: {e}")
        return None, None

def test_auth(session_token):
    """Test authentication"""
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {session_token}"
    }
    
    print(f"Testing with session token: {session_token}")
    
    try:
        response = requests.get(f"{BACKEND_URL}/auth/me", headers=headers, timeout=10)
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text}")
        return response.status_code == 200
    except Exception as e:
        print(f"Error: {e}")
        return False

def test_user_update(session_token):
    """Test user update"""
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {session_token}"
    }
    
    data = {
        "current_music": "Lo-fi Hip Hop",
        "current_subject": "Mathematics"
    }
    
    print(f"Testing user update with session token: {session_token}")
    
    try:
        response = requests.put(f"{BACKEND_URL}/users/me", headers=headers, json=data, timeout=10)
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text}")
        return response.status_code == 200
    except Exception as e:
        print(f"Error: {e}")
        return False

if __name__ == "__main__":
    user_id, session_token = setup_test_user()
    if user_id and session_token:
        print("\n--- Testing /auth/me ---")
        test_auth(session_token)
        
        print("\n--- Testing /users/me ---")
        test_user_update(session_token)
        
        # Check what's in the database
        print("\n--- Database Check ---")
        subprocess.run('mongosh --eval "use(\'test_database\'); print(\'Users:\'); db.users.find().toArray(); print(\'Sessions:\'); db.user_sessions.find().toArray();" --quiet', shell=True)