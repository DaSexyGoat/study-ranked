#!/usr/bin/env python3
"""
Backend API Testing for Study Ranked App - Remaining APIs Only
Tests remaining backend APIs after removing groups, notes, questions, messages, and follow/unfollow features.
"""

import requests
import json
import time
from datetime import datetime, timezone, timedelta
import subprocess
import sys

# Backend URL from frontend .env
BACKEND_URL = "https://studymode-analyzer.preview.emergentagent.com/api"

class StudyRankedTester:
    def __init__(self):
        self.session_token = None
        self.user_id = None
        self.test_results = {}
        
    def setup_test_user(self):
        """Create test user and session directly in MongoDB"""
        print("Setting up test user in MongoDB...")
        
        # Generate unique IDs
        timestamp = str(int(time.time()))
        user_id = f"user_test_{timestamp}"
        session_token = f"test_session_{timestamp}"
        
        # Use the working approach from debug script
        try:
            # Create user
            user_cmd = f'mongosh --eval "use(\'test_database\'); db.users.insertOne({{user_id: \'{user_id}\', email: \'testuser{timestamp}@studyranked.com\', name: \'Test User {timestamp}\', picture: \'https://example.com/avatar.jpg\', avatar_config: null, school_id: null, school_name: null, total_study_time: 0, current_streak: 0, longest_streak: 0, rank_points: 0, current_music: null, current_subject: null, milestones_achieved: [], created_at: new Date()}}); print(\'User created\');" --quiet'
            
            # Create session
            session_cmd = f'mongosh --eval "use(\'test_database\'); db.user_sessions.insertOne({{user_id: \'{user_id}\', session_token: \'{session_token}\', expires_at: new Date(Date.now() + 7*24*60*60*1000), created_at: new Date()}}); print(\'Session created\');" --quiet'
            
            user_result = subprocess.run(user_cmd, shell=True, capture_output=True, text=True)
            session_result = subprocess.run(session_cmd, shell=True, capture_output=True, text=True)
            
            if user_result.returncode == 0 and session_result.returncode == 0:
                self.user_id = user_id
                self.session_token = session_token
                print(f"✅ Test user created: {user_id}")
                print(f"✅ Session token: {session_token}")
                
                # Verify session was created
                verify_cmd = f'mongosh --eval "use(\'test_database\'); db.user_sessions.find({{session_token: \'{session_token}\'}}).toArray();" --quiet'
                verify_result = subprocess.run(verify_cmd, shell=True, capture_output=True, text=True)
                if "session_token" in verify_result.stdout:
                    print("✅ Session verified in database")
                    return True
                else:
                    print("❌ Session not found in database")
                    return False
            else:
                print(f"❌ Failed to create test user: {user_result.stderr} {session_result.stderr}")
                return False
        except Exception as e:
            print(f"❌ Error creating test user: {e}")
            return False
    
    def get_headers(self, auth=True):
        """Get request headers with optional authentication"""
        headers = {"Content-Type": "application/json"}
        if auth and self.session_token:
            headers["Authorization"] = f"Bearer {self.session_token}"
        return headers
    
    def test_endpoint(self, method, endpoint, data=None, auth=True, expected_status=200):
        """Test a single endpoint"""
        url = f"{BACKEND_URL}{endpoint}"
        headers = self.get_headers(auth)
        
        # Debug output
        # if auth and self.session_token:
        #     print(f"    DEBUG: Using session token: {self.session_token[:20]}...")
        
        try:
            if method.upper() == "GET":
                response = requests.get(url, headers=headers, timeout=10)
            elif method.upper() == "POST":
                response = requests.post(url, headers=headers, json=data, timeout=10)
            elif method.upper() == "PUT":
                response = requests.put(url, headers=headers, json=data, timeout=10)
            else:
                return False, f"Unsupported method: {method}"
            
            success = response.status_code == expected_status
            return success, {
                "status_code": response.status_code,
                "response": response.json() if response.headers.get('content-type', '').startswith('application/json') else response.text,
                "expected": expected_status
            }
        except requests.exceptions.RequestException as e:
            return False, f"Request failed: {e}"
        except Exception as e:
            return False, f"Error: {e}"
    
    def test_auth_endpoints(self):
        """Test authentication endpoints"""
        print("\n🔐 Testing Authentication Endpoints...")
        
        # Test get current user
        success, result = self.test_endpoint("GET", "/auth/me")
        self.test_results["auth_me"] = {"success": success, "details": result}
        print(f"  GET /auth/me: {'✅' if success else '❌'}")
        
        # Skip logout test until the end to preserve session
    
    def test_user_endpoints(self):
        """Test user management endpoints"""
        print("\n👤 Testing User Endpoints...")
        
        # Test update user
        update_data = {
            "current_music": "Lo-fi Hip Hop",
            "current_subject": "Mathematics"
        }
        success, result = self.test_endpoint("PUT", "/users/me", update_data)
        self.test_results["user_update"] = {"success": success, "details": result}
        print(f"  PUT /users/me: {'✅' if success else '❌'}")
        
        # Test get user by ID
        success, result = self.test_endpoint("GET", f"/users/{self.user_id}", auth=False)
        self.test_results["user_get"] = {"success": success, "details": result}
        print(f"  GET /users/{{id}}: {'✅' if success else '❌'}")
    
    def test_school_endpoints(self):
        """Test school endpoints"""
        print("\n🏫 Testing School Endpoints...")
        
        # Test get schools
        success, result = self.test_endpoint("GET", "/schools", auth=False)
        self.test_results["schools_get"] = {"success": success, "details": result}
        print(f"  GET /schools: {'✅' if success else '❌'}")
        
        # Test create school
        school_data = {
            "name": f"Test University {int(time.time())}",
            "colors": {"primary": "#1E40AF", "secondary": "#3B82F6"}
        }
        success, result = self.test_endpoint("POST", "/schools", school_data)
        self.test_results["schools_create"] = {"success": success, "details": result}
        print(f"  POST /schools: {'✅' if success else '❌'}")
        
        # Get school ID for further tests
        school_id = None
        if success and result.get("response"):
            school_id = result["response"].get("school_id")
        
        # Test join school (if we have a school_id)
        if school_id:
            success, result = self.test_endpoint("POST", f"/schools/{school_id}/join")
            self.test_results["schools_join"] = {"success": success, "details": result}
            print(f"  POST /schools/{{id}}/join: {'✅' if success else '❌'}")
        
        # Test school leaderboard
        success, result = self.test_endpoint("GET", "/schools/leaderboard", auth=False)
        self.test_results["schools_leaderboard"] = {"success": success, "details": result}
        print(f"  GET /schools/leaderboard: {'✅' if success else '❌'}")
        
        # Test monthly schools leaderboard
        success, result = self.test_endpoint("GET", "/leaderboard/schools/monthly", auth=False)
        self.test_results["schools_monthly_leaderboard"] = {"success": success, "details": result}
        print(f"  GET /leaderboard/schools/monthly: {'✅' if success else '❌'}")
        
        # Test monthly winner
        success, result = self.test_endpoint("GET", "/schools/winner", auth=False)
        self.test_results["schools_winner"] = {"success": success, "details": result}
        print(f"  GET /schools/winner: {'✅' if success else '❌'}")
        
        # Test top contributors
        success, result = self.test_endpoint("GET", "/schools/top-contributors", auth=False)
        self.test_results["schools_top_contributors"] = {"success": success, "details": result}
        print(f"  GET /schools/top-contributors: {'✅' if success else '❌'}")
        
        # Test seed Ontario universities
        success, result = self.test_endpoint("POST", "/schools/seed-ontario", auth=False)
        self.test_results["schools_seed_ontario"] = {"success": success, "details": result}
        print(f"  POST /schools/seed-ontario: {'✅' if success else '❌'}")
        
        return school_id
    
    def test_study_session_endpoints(self):
        """Test study session endpoints"""
        print("\n📚 Testing Study Session Endpoints...")
        
        # Test start study session
        success, result = self.test_endpoint("POST", "/study/start?study_mode=free")
        self.test_results["study_start"] = {"success": success, "details": result}
        print(f"  POST /study/start: {'✅' if success else '❌'}")
        
        # Get session ID for further tests
        session_id = None
        if success and result.get("response"):
            session_id = result["response"].get("session_id")
        
        if session_id:
            # Test pause session
            pause_data = {"duration_seconds": 1800}  # 30 minutes
            success, result = self.test_endpoint("POST", f"/study/pause/{session_id}?duration_seconds=1800")
            self.test_results["study_pause"] = {"success": success, "details": result}
            print(f"  POST /study/pause/{{id}}: {'✅' if success else '❌'}")
            
            # Test early exit
            success, result = self.test_endpoint("POST", f"/study/early-exit/{session_id}")
            self.test_results["study_early_exit"] = {"success": success, "details": result}
            print(f"  POST /study/early-exit/{{id}}: {'✅' if success else '❌'}")
            
            # Test end session
            success, result = self.test_endpoint("POST", f"/study/end/{session_id}?duration_seconds=3600")
            self.test_results["study_end"] = {"success": success, "details": result}
            print(f"  POST /study/end/{{id}}: {'✅' if success else '❌'}")
        
        # Test get active session
        success, result = self.test_endpoint("GET", "/study/active")
        self.test_results["study_active"] = {"success": success, "details": result}
        print(f"  GET /study/active: {'✅' if success else '❌'}")
    
    def test_group_endpoints(self):
        """Test group endpoints"""
        print("\n👥 Testing Group Endpoints...")
        
        # Test get groups
        success, result = self.test_endpoint("GET", "/groups")
        self.test_results["groups_get"] = {"success": success, "details": result}
        print(f"  GET /groups: {'✅' if success else '❌'}")
        
        # Test create group
        group_data = {
            "name": f"Study Group {int(time.time())}",
            "study_mode": "pomodoro",
            "pomodoro_study_mins": 25,
            "pomodoro_break_mins": 5,
            "lockin_hours": 2.0
        }
        success, result = self.test_endpoint("POST", "/groups", group_data)
        self.test_results["groups_create"] = {"success": success, "details": result}
        print(f"  POST /groups: {'✅' if success else '❌'}")
        
        # Get group ID for further tests
        group_id = None
        if success and result.get("response"):
            group_id = result["response"].get("group_id")
        
        if group_id:
            # Test join group
            success, result = self.test_endpoint("POST", f"/groups/{group_id}/join")
            self.test_results["groups_join"] = {"success": success, "details": result}
            print(f"  POST /groups/{{id}}/join: {'✅' if success else '❌'}")
            
            # Test start group session
            success, result = self.test_endpoint("POST", f"/groups/{group_id}/start-session")
            self.test_results["groups_start_session"] = {"success": success, "details": result}
            print(f"  POST /groups/{{id}}/start-session: {'✅' if success else '❌'}")
            
            # Test group leaderboard
            success, result = self.test_endpoint("GET", f"/groups/{group_id}/leaderboard", auth=False)
            self.test_results["groups_leaderboard"] = {"success": success, "details": result}
            print(f"  GET /groups/{{id}}/leaderboard: {'✅' if success else '❌'}")
    
    def test_notes_endpoints(self):
        """Test notes endpoints"""
        print("\n📝 Testing Notes Endpoints...")
        
        # Test get notes
        success, result = self.test_endpoint("GET", "/notes", auth=False)
        self.test_results["notes_get"] = {"success": success, "details": result}
        print(f"  GET /notes: {'✅' if success else '❌'}")
        
        # Test create note
        note_data = {
            "title": "Calculus Study Tips",
            "content": "Remember to practice derivatives daily and understand the fundamental theorem of calculus.",
            "subject": "Mathematics"
        }
        success, result = self.test_endpoint("POST", "/notes", note_data)
        self.test_results["notes_create"] = {"success": success, "details": result}
        print(f"  POST /notes: {'✅' if success else '❌'}")
        
        # Get note ID for thumbs up test
        note_id = None
        if success and result.get("response"):
            note_id = result["response"].get("note_id")
        
        if note_id:
            # Test thumbs up note
            success, result = self.test_endpoint("POST", f"/notes/{note_id}/thumbs-up")
            self.test_results["notes_thumbs_up"] = {"success": success, "details": result}
            print(f"  POST /notes/{{id}}/thumbs-up: {'✅' if success else '❌'}")
    
    def test_questions_endpoints(self):
        """Test Q&A endpoints"""
        print("\n❓ Testing Q&A Endpoints...")
        
        # Test get questions
        success, result = self.test_endpoint("GET", "/questions", auth=False)
        self.test_results["questions_get"] = {"success": success, "details": result}
        print(f"  GET /questions: {'✅' if success else '❌'}")
        
        # Test create question
        question_data = {
            "title": "How to solve quadratic equations?",
            "content": "I'm struggling with the quadratic formula. Can someone explain the steps?",
            "subject": "Mathematics"
        }
        success, result = self.test_endpoint("POST", "/questions", question_data)
        self.test_results["questions_create"] = {"success": success, "details": result}
        print(f"  POST /questions: {'✅' if success else '❌'}")
        
        # Get question ID for answer tests
        question_id = None
        if success and result.get("response"):
            question_id = result["response"].get("question_id")
        
        if question_id:
            # Test add answer
            answer_data = {
                "content": "The quadratic formula is x = (-b ± √(b²-4ac)) / 2a. First identify a, b, and c from your equation ax² + bx + c = 0, then substitute into the formula."
            }
            success, result = self.test_endpoint("POST", f"/questions/{question_id}/answers", answer_data)
            self.test_results["questions_add_answer"] = {"success": success, "details": result}
            print(f"  POST /questions/{{id}}/answers: {'✅' if success else '❌'}")
            
            # Get answer ID for thumbs up test
            answer_id = None
            if success and result.get("response"):
                answer_id = result["response"].get("answer_id")
            
            if answer_id:
                # Test thumbs up answer
                success, result = self.test_endpoint("POST", f"/questions/{question_id}/answers/{answer_id}/thumbs-up")
                self.test_results["questions_thumbs_up_answer"] = {"success": success, "details": result}
                print(f"  POST /questions/{{qid}}/answers/{{aid}}/thumbs-up: {'✅' if success else '❌'}")
    
    def test_leaderboard_endpoints(self):
        """Test leaderboard endpoints"""
        print("\n🏆 Testing Leaderboard Endpoints...")
        
        # Test global leaderboard with different periods
        periods = ["all", "day", "week", "month"]
        for period in periods:
            success, result = self.test_endpoint("GET", f"/leaderboard/global?period={period}", auth=False)
            self.test_results[f"leaderboard_global_{period}"] = {"success": success, "details": result}
            print(f"  GET /leaderboard/global (period={period}): {'✅' if success else '❌'}")
        
        # Test study time leaderboard
        success, result = self.test_endpoint("GET", "/leaderboard/study-time", auth=False)
        self.test_results["leaderboard_study_time"] = {"success": success, "details": result}
        print(f"  GET /leaderboard/study-time: {'✅' if success else '❌'}")
        
        # Test school leaderboard (using a dummy school ID)
        success, result = self.test_endpoint("GET", "/leaderboard/school/school_test123", auth=False)
        self.test_results["leaderboard_school"] = {"success": success, "details": result}
        print(f"  GET /leaderboard/school/{{id}}: {'✅' if success else '❌'}")
    
    def test_milestone_endpoints(self):
        """Test milestone endpoints"""
        print("\n🎯 Testing Milestone Endpoints...")
        
        # Test get all milestones
        success, result = self.test_endpoint("GET", "/milestones", auth=False)
        self.test_results["milestones_all"] = {"success": success, "details": result}
        print(f"  GET /milestones: {'✅' if success else '❌'}")
        
        # Test get my milestones
        success, result = self.test_endpoint("GET", "/milestones/my")
        self.test_results["milestones_my"] = {"success": success, "details": result}
        print(f"  GET /milestones/my: {'✅' if success else '❌'}")
    
    def run_all_tests(self):
        """Run all backend tests for remaining APIs"""
        print("🚀 Starting Study Ranked Backend API Tests - Remaining APIs Only")
        print(f"Backend URL: {BACKEND_URL}")
        print("Testing: Auth, Users, Schools, Study Sessions, Leaderboards, Milestones")
        
        # Setup test user
        if not self.setup_test_user():
            print("❌ Failed to setup test user. Aborting tests.")
            return False
        
        # Run test suites for remaining APIs only
        self.test_auth_endpoints()
        self.test_user_endpoints()
        self.test_school_endpoints()
        self.test_study_session_endpoints()
        self.test_leaderboard_endpoints()
        self.test_milestone_endpoints()
        
        # Test logout last to preserve session for other tests
        print("\n🔐 Testing Logout...")
        success, result = self.test_endpoint("POST", "/auth/logout")
        self.test_results["auth_logout"] = {"success": success, "details": result}
        print(f"  POST /auth/logout: {'✅' if success else '❌'}")
        
        # Print summary
        self.print_summary()
        return True
    
    def print_summary(self):
        """Print test results summary"""
        print("\n" + "="*60)
        print("📊 TEST RESULTS SUMMARY")
        print("="*60)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results.values() if result["success"])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests} ✅")
        print(f"Failed: {failed_tests} ❌")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if failed_tests > 0:
            print("\n❌ FAILED TESTS:")
            for test_name, result in self.test_results.items():
                if not result["success"]:
                    print(f"  - {test_name}: {result['details']}")
        
        print("\n" + "="*60)

if __name__ == "__main__":
    tester = StudyRankedTester()
    tester.run_all_tests()