from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, Cookie
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import httpx
import socketio
import pytz

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Socket.IO setup
sio = socketio.AsyncServer(async_mode='asgi', cors_allowed_origins='*')

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ======================= MODELS =======================

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    avatar_config: Optional[Dict[str, str]] = None
    school_id: Optional[str] = None
    school_name: Optional[str] = None
    country: Optional[str] = None  # Country code (e.g., "US", "CA", "GB")
    total_study_time: int = 0  # in seconds
    current_streak: int = 0
    longest_streak: int = 0
    rank_points: int = 0
    current_music: Optional[str] = None
    current_subject: Optional[str] = None
    is_studying: bool = False  # Currently in a study session
    music_listening: bool = False  # Listening to music while studying
    current_session_start: Optional[datetime] = None  # When current session started
    followers: List[str] = []  # List of user_ids who follow this user
    following: List[str] = []  # List of user_ids this user follows
    milestones_achieved: List[str] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: str
    name: str
    picture: Optional[str] = None

class UserUpdate(BaseModel):
    avatar_config: Optional[Dict[str, str]] = None
    school_id: Optional[str] = None
    school_name: Optional[str] = None
    current_music: Optional[str] = None
    current_subject: Optional[str] = None
    country: Optional[str] = None
    music_listening: Optional[bool] = None

class School(BaseModel):
    school_id: str
    name: str
    colors: Dict[str, str]  # primary, secondary
    logo: Optional[str] = "🎓"  # Emoji or URL to logo
    total_study_hours: int = 0
    member_count: int = 0
    monthly_hours: int = 0
    is_monthly_winner: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SchoolCreate(BaseModel):
    name: str
    colors: Dict[str, str]
    logo: Optional[str] = "🎓"

class StudyGroup(BaseModel):
    group_id: str
    name: str
    creator_id: str
    members: List[str] = []
    study_mode: str = "free"  # free, pomodoro, lockin
    pomodoro_study_mins: int = 45
    pomodoro_break_mins: int = 15
    lockin_hours: float = 2.0
    is_active_session: bool = False
    session_start_time: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class GroupCreate(BaseModel):
    name: str
    study_mode: str = "free"
    pomodoro_study_mins: int = 45
    pomodoro_break_mins: int = 15
    lockin_hours: float = 2.0

class StudySession(BaseModel):
    session_id: str
    user_id: str
    group_id: Optional[str] = None
    start_time: datetime
    end_time: Optional[datetime] = None
    duration_seconds: int = 0
    study_mode: str = "free"
    breaks_taken: int = 0
    early_exits: int = 0
    completed: bool = False

class Note(BaseModel):
    note_id: str
    user_id: str
    user_name: str
    title: str
    content: str
    subject: Optional[str] = None
    thumbs_up: int = 0
    thumbs_up_users: List[str] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class NoteCreate(BaseModel):
    title: str
    content: str
    subject: Optional[str] = None

class Question(BaseModel):
    question_id: str
    user_id: str
    user_name: str
    title: str
    content: str
    subject: Optional[str] = None
    answers: List[Dict[str, Any]] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class QuestionCreate(BaseModel):
    title: str
    content: str
    subject: Optional[str] = None

class Answer(BaseModel):
    answer_id: str
    user_id: str
    user_name: str
    content: str
    thumbs_up: int = 0
    thumbs_up_users: List[str] = []
    is_accepted: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AnswerCreate(BaseModel):
    content: str

class Message(BaseModel):
    message_id: str
    sender_id: str
    sender_name: str
    receiver_id: str
    receiver_name: str
    content: str
    read: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MessageCreate(BaseModel):
    receiver_id: str
    content: str

class SessionData(BaseModel):
    user_id: str
    session_token: str
    expires_at: datetime

class Milestone(BaseModel):
    milestone_id: str
    name: str
    description: str
    hours_required: int
    badge_icon: str
    points_reward: int

# Predefined Milestones
MILESTONES = [
    {"milestone_id": "m1", "name": "First Step", "description": "Study for 1 hour total", "hours_required": 1, "badge_icon": "star", "points_reward": 10},
    {"milestone_id": "m2", "name": "Getting Started", "description": "Study for 5 hours total", "hours_required": 5, "badge_icon": "fire", "points_reward": 50},
    {"milestone_id": "m3", "name": "Study Warrior", "description": "Study for 10 hours total", "hours_required": 10, "badge_icon": "trophy", "points_reward": 100},
    {"milestone_id": "m4", "name": "Knowledge Seeker", "description": "Study for 25 hours total", "hours_required": 25, "badge_icon": "book", "points_reward": 250},
    {"milestone_id": "m5", "name": "Scholar", "description": "Study for 50 hours total", "hours_required": 50, "badge_icon": "graduation-cap", "points_reward": 500},
    {"milestone_id": "m6", "name": "Master", "description": "Study for 100 hours total", "hours_required": 100, "badge_icon": "crown", "points_reward": 1000},
]

# ======================= AUTH =======================

async def get_session_token(request: Request) -> Optional[str]:
    # Check cookie first
    session_token = request.cookies.get("session_token")
    if session_token:
        return session_token
    # Check Authorization header
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        return auth_header.replace("Bearer ", "")
    return None

async def get_current_user(request: Request) -> Optional[User]:
    session_token = await get_session_token(request)
    if not session_token:
        return None
    
    session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
    if not session:
        return None
    
    expires_at = session["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    if expires_at < datetime.now(timezone.utc):
        return None
    
    user_doc = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if user_doc:
        return User(**user_doc)
    return None

async def require_auth(request: Request) -> User:
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

# ======================= AUTH ROUTES =======================

@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    session_id = request.headers.get("X-Session-ID")
    if not session_id:
        raise HTTPException(status_code=400, detail="Missing session ID")
    
    async with httpx.AsyncClient() as client:
        auth_response = await client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        
        if auth_response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session")
        
        user_data = auth_response.json()
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data["email"]}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        new_user = {
            "user_id": user_id,
            "email": user_data["email"],
            "name": user_data["name"],
            "picture": user_data.get("picture"),
            "avatar_config": None,
            "school_id": None,
            "school_name": None,
            "country": None,
            "total_study_time": 0,
            "current_streak": 0,
            "longest_streak": 0,
            "rank_points": 0,
            "current_music": None,
            "current_subject": None,
            "is_studying": False,
            "music_listening": False,
            "current_session_start": None,
            "followers": [],
            "following": [],
            "milestones_achieved": [],
            "created_at": datetime.now(timezone.utc)
        }
        await db.users.insert_one(new_user)
    
    # Create session
    session_token = user_data["session_token"]
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    
    await db.user_sessions.delete_many({"user_id": user_id})
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at,
        "created_at": datetime.now(timezone.utc)
    })
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return user

@api_router.get("/auth/me")
async def get_me(current_user: User = Depends(require_auth)):
    return current_user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    session_token = await get_session_token(request)
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out"}

# ======================= USER ROUTES =======================

@api_router.put("/users/me")
async def update_user(update: UserUpdate, current_user: User = Depends(require_auth)):
    update_dict = {k: v for k, v in update.dict().items() if v is not None}
    if update_dict:
        await db.users.update_one(
            {"user_id": current_user.user_id},
            {"$set": update_dict}
        )
    user = await db.users.find_one({"user_id": current_user.user_id}, {"_id": 0})
    return user

@api_router.get("/users/{user_id}")
async def get_user(user_id: str):
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

# ======================= SCHOOL ROUTES =======================

@api_router.get("/schools")
async def get_schools():
    schools = await db.schools.find({}, {"_id": 0}).to_list(100)
    return schools

@api_router.post("/schools")
async def create_school(school: SchoolCreate, current_user: User = Depends(require_auth)):
    school_id = f"school_{uuid.uuid4().hex[:8]}"
    school_doc = {
        "school_id": school_id,
        "name": school.name,
        "colors": school.colors,
        "total_study_hours": 0,
        "member_count": 1,
        "monthly_hours": 0,
        "is_monthly_winner": False,
        "created_at": datetime.now(timezone.utc)
    }
    await db.schools.insert_one(school_doc)
    
    # Add user to school
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$set": {"school_id": school_id, "school_name": school.name}}
    )
    
    # Return clean document without MongoDB ObjectId
    return {
        "school_id": school_id,
        "name": school.name,
        "colors": school.colors,
        "total_study_hours": 0,
        "member_count": 1,
        "monthly_hours": 0,
        "is_monthly_winner": False,
        "created_at": school_doc["created_at"]
    }

@api_router.post("/schools/{school_id}/join")
async def join_school(school_id: str, current_user: User = Depends(require_auth)):
    school = await db.schools.find_one({"school_id": school_id}, {"_id": 0})
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$set": {"school_id": school_id, "school_name": school["name"]}}
    )
    
    await db.schools.update_one(
        {"school_id": school_id},
        {"$inc": {"member_count": 1}}
    )
    
    return {"message": "Joined school successfully"}

@api_router.get("/schools/leaderboard")
async def get_school_leaderboard():
    schools = await db.schools.find({}, {"_id": 0}).sort("monthly_hours", -1).to_list(100)
    return schools

@api_router.get("/leaderboard/schools/monthly")
async def get_schools_monthly_leaderboard():
    """
    Get schools ranked by monthly study time with active student counts
    Returns: List of schools with their monthly totals and currently active/studying students
    """
    # Calculate monthly time range
    start_time, end_time = get_est_time_range("month")
    
    # Get all schools
    schools = await db.schools.find({}, {"_id": 0}).to_list(100)
    
    result = []
    for school in schools:
        # Get monthly study time for this school from study_sessions
        pipeline = [
            {
                "$lookup": {
                    "from": "users",
                    "localField": "user_id",
                    "foreignField": "user_id",
                    "as": "user"
                }
            },
            {
                "$unwind": "$user"
            },
            {
                "$match": {
                    "user.school_id": school["school_id"],
                    "start_time": {"$gte": start_time, "$lte": end_time},
                    "completed": True
                }
            },
            {
                "$group": {
                    "_id": None,
                    "total_seconds": {"$sum": "$duration_seconds"}
                }
            }
        ]
        
        monthly_stats = await db.study_sessions.aggregate(pipeline).to_list(1)
        monthly_seconds = monthly_stats[0]["total_seconds"] if monthly_stats else 0
        
        # Count currently active/studying students from this school
        active_count = await db.users.count_documents({
            "school_id": school["school_id"],
            "is_studying": True
        })
        
        result.append({
            "school_id": school["school_id"],
            "name": school["name"],
            "colors": school["colors"],
            "logo": school.get("logo", "🎓"),
            "monthly_study_seconds": monthly_seconds,
            "monthly_study_hours": monthly_seconds / 3600,
            "active_students_count": active_count,
            "member_count": school.get("member_count", 0)
        })
    
    # Sort by monthly study time
    result.sort(key=lambda x: x["monthly_study_seconds"], reverse=True)
    return result

@api_router.get("/schools/winner")
async def get_monthly_winner():
    """
    Get the current month's winning school (most study hours this month)
    """
    # Get monthly rankings
    start_time, end_time = get_est_time_range("month")
    
    # Get all schools with their monthly stats
    schools = await db.schools.find({}, {"_id": 0}).to_list(100)
    
    if not schools:
        return None
    
    # Calculate monthly study time for each school
    school_stats = []
    for school in schools:
        pipeline = [
            {
                "$lookup": {
                    "from": "users",
                    "localField": "user_id",
                    "foreignField": "user_id",
                    "as": "user"
                }
            },
            {
                "$unwind": "$user"
            },
            {
                "$match": {
                    "user.school_id": school["school_id"],
                    "start_time": {"$gte": start_time, "$lte": end_time},
                    "completed": True
                }
            },
            {
                "$group": {
                    "_id": None,
                    "total_seconds": {"$sum": "$duration_seconds"}
                }
            }
        ]
        
        monthly_stats = await db.study_sessions.aggregate(pipeline).to_list(1)
        monthly_seconds = monthly_stats[0]["total_seconds"] if monthly_stats else 0
        
        school_stats.append({
            **school,
            "monthly_study_seconds": monthly_seconds,
            "monthly_study_hours": monthly_seconds / 3600
        })
    
    # Sort by monthly study time and get winner
    school_stats.sort(key=lambda x: x["monthly_study_seconds"], reverse=True)
    
    if school_stats and school_stats[0]["monthly_study_seconds"] > 0:
        return school_stats[0]
    
    return None

@api_router.get("/schools/top-contributors")
async def get_schools_top_contributors(limit_per_school: int = 3):
    """
    Get top contributors for each school, grouped by school ranking
    Returns schools in order of total monthly study time, with top contributors for each
    """
    # Get schools ranked by monthly study time
    schools_response = await get_schools_monthly_leaderboard()
    
    result = []
    for school in schools_response:
        # Get top contributors for this school (monthly)
        top_users = await get_school_user_leaderboard(
            school_id=school["school_id"], 
            period="month", 
            limit=limit_per_school
        )
        
        result.append({
            "school": school,
            "top_contributors": top_users
        })
    
    return result

@api_router.post("/schools/seed-ontario")
async def seed_ontario_universities():
    """
    Seed the database with major Ontario universities
    Only creates schools that don't already exist
    """
    ontario_schools = [
        {
            "school_id": "uoft",
            "name": "University of Toronto",
            "colors": {"primary": "#1E3765", "secondary": "#FFFFFF"},
            "logo": "https://upload.wikimedia.org/wikipedia/en/thumb/3/35/University_of_Toronto_coat_of_arms.svg/200px-University_of_Toronto_coat_of_arms.svg.png",
        },
        {
            "school_id": "queens",
            "name": "Queen's University",
            "colors": {"primary": "#002452", "secondary": "#FABD0F"},
            "logo": "https://upload.wikimedia.org/wikipedia/en/thumb/9/9e/Queen%27s_University_coat_of_arms.svg/150px-Queen%27s_University_coat_of_arms.svg.png",
        },
        {
            "school_id": "western",
            "name": "Western University",
            "colors": {"primary": "#4F2683", "secondary": "#FFFFFF"},
            "logo": "https://upload.wikimedia.org/wikipedia/en/thumb/7/71/University_of_Western_Ontario_seal.svg/150px-University_of_Western_Ontario_seal.svg.png",
        },
        {
            "school_id": "laurier",
            "name": "Wilfrid Laurier University",
            "colors": {"primary": "#6A3997", "secondary": "#FFC845"},
            "logo": "https://upload.wikimedia.org/wikipedia/en/thumb/0/0e/Wilfrid_Laurier_University_seal.svg/150px-Wilfrid_Laurier_University_seal.svg.png",
        },
        {
            "school_id": "mcmaster",
            "name": "McMaster University",
            "colors": {"primary": "#A6192E", "secondary": "#FFD700"},
            "logo": "https://upload.wikimedia.org/wikipedia/en/thumb/0/0f/McMaster_University_Coat_of_Arms.svg/150px-McMaster_University_Coat_of_Arms.svg.png",
        },
        {
            "school_id": "waterloo",
            "name": "University of Waterloo",
            "colors": {"primary": "#000000", "secondary": "#FFD54F"},
            "logo": "https://upload.wikimedia.org/wikipedia/en/thumb/6/6e/University_of_Waterloo_seal.svg/150px-University_of_Waterloo_seal.svg.png",
        },
        {
            "school_id": "tmu",
            "name": "Toronto Metropolitan University",
            "colors": {"primary": "#004c9b", "secondary": "#ffdc00"},
            "logo": "https://upload.wikimedia.org/wikipedia/en/thumb/6/6e/Toronto_Metropolitan_University_coat_of_arms.svg/150px-Toronto_Metropolitan_University_coat_of_arms.svg.png",
        },
        {
            "school_id": "york",
            "name": "York University",
            "colors": {"primary": "#E31837", "secondary": "#FFFFFF"},
            "logo": "https://upload.wikimedia.org/wikipedia/en/thumb/a/a8/York_University_coat_of_arms.svg/150px-York_University_coat_of_arms.svg.png",
        },
        {
            "school_id": "carleton",
            "name": "Carleton University",
            "colors": {"primary": "#000000", "secondary": "#C0C0C0"},
            "logo": "https://upload.wikimedia.org/wikipedia/en/thumb/6/6e/Carleton_University_CoA.svg/150px-Carleton_University_CoA.svg.png",
        },
        {
            "school_id": "ottawa",
            "name": "University of Ottawa",
            "colors": {"primary": "#8F001A", "secondary": "#006341"},
            "logo": "https://upload.wikimedia.org/wikipedia/en/thumb/f/f9/University_of_Ottawa_seal.svg/150px-University_of_Ottawa_seal.svg.png",
        }
    ]
    
    created = []
    existing = []
    
    for school_data in ontario_schools:
        # Check if school already exists
        existing_school = await db.schools.find_one({"school_id": school_data["school_id"]})
        if existing_school:
            existing.append(school_data["name"])
            continue
        
        school_doc = {
            **school_data,
            "total_study_hours": 0,
            "member_count": 0,
            "monthly_hours": 0,
            "is_monthly_winner": False,
            "created_at": datetime.now(timezone.utc)
        }
        await db.schools.insert_one(school_doc)
        created.append(school_data["name"])
    
    return {
        "message": "Ontario universities seeded",
        "created": created,
        "existing": existing
    }

# ======================= STUDY SESSION ROUTES =======================

@api_router.post("/study/start")
async def start_study_session(
    group_id: Optional[str] = None,
    study_mode: str = "free",
    current_user: User = Depends(require_auth)
):
    session_id = f"session_{uuid.uuid4().hex[:12]}"
    start_time = datetime.now(timezone.utc)
    session = {
        "session_id": session_id,
        "user_id": current_user.user_id,
        "group_id": group_id,
        "start_time": start_time,
        "end_time": None,
        "duration_seconds": 0,
        "study_mode": study_mode,
        "breaks_taken": 0,
        "early_exits": 0,
        "completed": False
    }
    await db.study_sessions.insert_one(session)
    
    # Update user status to studying
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$set": {"is_studying": True, "current_session_start": start_time}}
    )
    
    # Emit WebSocket event for real-time updates
    user_data = await db.users.find_one({"user_id": current_user.user_id}, {"_id": 0})
    await sio.emit("study_started", {
        "user_id": current_user.user_id,
        "user_name": current_user.name,
        "session_start": start_time.isoformat(),
        "music_listening": user_data.get("music_listening", False),
        "school_id": user_data.get("school_id")
    }, room="global_leaderboard")
    
    # Emit school-specific update if user has a school
    if user_data.get("school_id"):
        # Get updated active count for the school
        active_count = await db.users.count_documents({
            "school_id": user_data["school_id"],
            "is_studying": True
        })
        await sio.emit("school_active_update", {
            "school_id": user_data["school_id"],
            "active_count": active_count
        }, room="school_leaderboard")
    
    # Return clean document without MongoDB ObjectId
    return {
        "session_id": session_id,
        "user_id": current_user.user_id,
        "group_id": group_id,
        "start_time": start_time,
        "end_time": None,
        "duration_seconds": 0,
        "study_mode": study_mode,
        "breaks_taken": 0,
        "early_exits": 0,
        "completed": False
    }

@api_router.post("/study/pause/{session_id}")
async def pause_study_session(
    session_id: str,
    duration_seconds: int,
    current_user: User = Depends(require_auth)
):
    await db.study_sessions.update_one(
        {"session_id": session_id, "user_id": current_user.user_id},
        {"$set": {"duration_seconds": duration_seconds}}
    )
    return {"message": "Session paused"}

@api_router.post("/study/early-exit/{session_id}")
async def record_early_exit(
    session_id: str,
    current_user: User = Depends(require_auth)
):
    await db.study_sessions.update_one(
        {"session_id": session_id, "user_id": current_user.user_id},
        {"$inc": {"early_exits": 1}}
    )
    return {"show_ad": True}

@api_router.post("/study/end/{session_id}")
async def end_study_session(
    session_id: str,
    duration_seconds: int,
    current_user: User = Depends(require_auth)
):
    await db.study_sessions.update_one(
        {"session_id": session_id, "user_id": current_user.user_id},
        {
            "$set": {
                "end_time": datetime.now(timezone.utc),
                "duration_seconds": duration_seconds,
                "completed": True
            }
        }
    )
    
    # Update user total study time and studying status
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {
            "$inc": {"total_study_time": duration_seconds},
            "$set": {"is_studying": False, "current_session_start": None}
        }
    )
    
    # Update school hours if user has a school
    if current_user.school_id:
        hours = duration_seconds / 3600
        await db.schools.update_one(
            {"school_id": current_user.school_id},
            {"$inc": {"total_study_hours": hours, "monthly_hours": hours}}
        )
    
    # Check milestones
    user = await db.users.find_one({"user_id": current_user.user_id}, {"_id": 0})
    total_hours = user["total_study_time"] / 3600
    achieved = user.get("milestones_achieved", [])
    new_milestones = []
    
    for milestone in MILESTONES:
        if milestone["milestone_id"] not in achieved and total_hours >= milestone["hours_required"]:
            new_milestones.append(milestone["milestone_id"])
            await db.users.update_one(
                {"user_id": current_user.user_id},
                {
                    "$push": {"milestones_achieved": milestone["milestone_id"]},
                    "$inc": {"rank_points": milestone["points_reward"]}
                }
            )
    
    # Emit WebSocket event for study ended
    await sio.emit("study_ended", {
        "user_id": current_user.user_id,
        "duration_seconds": duration_seconds,
        "school_id": current_user.school_id
    }, room="global_leaderboard")
    
    # Emit school-specific update if user has a school
    if current_user.school_id:
        # Get updated active count for the school
        active_count = await db.users.count_documents({
            "school_id": current_user.school_id,
            "is_studying": True
        })
        await sio.emit("school_active_update", {
            "school_id": current_user.school_id,
            "active_count": active_count
        }, room="school_leaderboard")
    
    return {
        "message": "Session ended",
        "duration_seconds": duration_seconds,
        "new_milestones": new_milestones
    }

@api_router.get("/study/active")
async def get_active_session(current_user: User = Depends(require_auth)):
    session = await db.study_sessions.find_one(
        {"user_id": current_user.user_id, "completed": False},
        {"_id": 0}
    )
    return session

# ======================= GROUP ROUTES =======================

@api_router.get("/groups")
async def get_groups(current_user: User = Depends(require_auth)):
    groups = await db.groups.find(
        {"members": current_user.user_id},
        {"_id": 0}
    ).to_list(50)
    return groups

@api_router.post("/groups")
async def create_group(group: GroupCreate, current_user: User = Depends(require_auth)):
    group_id = f"group_{uuid.uuid4().hex[:8]}"
    created_at = datetime.now(timezone.utc)
    group_doc = {
        "group_id": group_id,
        "name": group.name,
        "creator_id": current_user.user_id,
        "members": [current_user.user_id],
        "study_mode": group.study_mode,
        "pomodoro_study_mins": group.pomodoro_study_mins,
        "pomodoro_break_mins": group.pomodoro_break_mins,
        "lockin_hours": group.lockin_hours,
        "is_active_session": False,
        "session_start_time": None,
        "created_at": created_at
    }
    await db.groups.insert_one(group_doc)
    
    # Return clean document without MongoDB ObjectId
    return {
        "group_id": group_id,
        "name": group.name,
        "creator_id": current_user.user_id,
        "members": [current_user.user_id],
        "study_mode": group.study_mode,
        "pomodoro_study_mins": group.pomodoro_study_mins,
        "pomodoro_break_mins": group.pomodoro_break_mins,
        "lockin_hours": group.lockin_hours,
        "is_active_session": False,
        "session_start_time": None,
        "created_at": created_at
    }

@api_router.post("/groups/{group_id}/join")
async def join_group(group_id: str, current_user: User = Depends(require_auth)):
    result = await db.groups.update_one(
        {"group_id": group_id},
        {"$addToSet": {"members": current_user.user_id}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Group not found")
    return {"message": "Joined group"}

@api_router.post("/groups/{group_id}/start-session")
async def start_group_session(group_id: str, current_user: User = Depends(require_auth)):
    group = await db.groups.find_one({"group_id": group_id}, {"_id": 0})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    if group["creator_id"] != current_user.user_id:
        raise HTTPException(status_code=403, detail="Only group creator can start sessions")
    
    await db.groups.update_one(
        {"group_id": group_id},
        {
            "$set": {
                "is_active_session": True,
                "session_start_time": datetime.now(timezone.utc)
            }
        }
    )
    return {"message": "Session started"}

@api_router.get("/groups/{group_id}/leaderboard")
async def get_group_leaderboard(group_id: str):
    group = await db.groups.find_one({"group_id": group_id}, {"_id": 0})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    members = await db.users.find(
        {"user_id": {"$in": group["members"]}},
        {"_id": 0}
    ).sort("total_study_time", -1).to_list(100)
    
    return members

# ======================= NOTES ROUTES =======================

@api_router.get("/notes")
async def get_notes(subject: Optional[str] = None):
    query = {}
    if subject:
        query["subject"] = subject
    notes = await db.notes.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return notes

@api_router.post("/notes")
async def create_note(note: NoteCreate, current_user: User = Depends(require_auth)):
    note_id = f"note_{uuid.uuid4().hex[:8]}"
    created_at = datetime.now(timezone.utc)
    note_doc = {
        "note_id": note_id,
        "user_id": current_user.user_id,
        "user_name": current_user.name,
        "title": note.title,
        "content": note.content,
        "subject": note.subject,
        "thumbs_up": 0,
        "thumbs_up_users": [],
        "created_at": created_at
    }
    await db.notes.insert_one(note_doc)
    
    # Return clean document without MongoDB ObjectId
    return {
        "note_id": note_id,
        "user_id": current_user.user_id,
        "user_name": current_user.name,
        "title": note.title,
        "content": note.content,
        "subject": note.subject,
        "thumbs_up": 0,
        "thumbs_up_users": [],
        "created_at": created_at
    }

@api_router.post("/notes/{note_id}/thumbs-up")
async def thumbs_up_note(note_id: str, current_user: User = Depends(require_auth)):
    note = await db.notes.find_one({"note_id": note_id}, {"_id": 0})
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    
    if current_user.user_id in note.get("thumbs_up_users", []):
        raise HTTPException(status_code=400, detail="Already liked")
    
    await db.notes.update_one(
        {"note_id": note_id},
        {
            "$inc": {"thumbs_up": 1},
            "$push": {"thumbs_up_users": current_user.user_id}
        }
    )
    
    # Boost note creator's rank
    await db.users.update_one(
        {"user_id": note["user_id"]},
        {"$inc": {"rank_points": 5}}
    )
    
    return {"message": "Liked!"}

# ======================= Q&A ROUTES =======================

@api_router.get("/questions")
async def get_questions(subject: Optional[str] = None):
    query = {}
    if subject:
        query["subject"] = subject
    questions = await db.questions.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return questions

@api_router.post("/questions")
async def create_question(question: QuestionCreate, current_user: User = Depends(require_auth)):
    question_id = f"q_{uuid.uuid4().hex[:8]}"
    created_at = datetime.now(timezone.utc)
    question_doc = {
        "question_id": question_id,
        "user_id": current_user.user_id,
        "user_name": current_user.name,
        "title": question.title,
        "content": question.content,
        "subject": question.subject,
        "answers": [],
        "created_at": created_at
    }
    await db.questions.insert_one(question_doc)
    
    # Return clean document without MongoDB ObjectId
    return {
        "question_id": question_id,
        "user_id": current_user.user_id,
        "user_name": current_user.name,
        "title": question.title,
        "content": question.content,
        "subject": question.subject,
        "answers": [],
        "created_at": created_at
    }

@api_router.post("/questions/{question_id}/answers")
async def add_answer(question_id: str, answer: AnswerCreate, current_user: User = Depends(require_auth)):
    answer_id = f"a_{uuid.uuid4().hex[:8]}"
    answer_doc = {
        "answer_id": answer_id,
        "user_id": current_user.user_id,
        "user_name": current_user.name,
        "content": answer.content,
        "thumbs_up": 0,
        "thumbs_up_users": [],
        "is_accepted": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.questions.update_one(
        {"question_id": question_id},
        {"$push": {"answers": answer_doc}}
    )
    
    return answer_doc

@api_router.post("/questions/{question_id}/answers/{answer_id}/thumbs-up")
async def thumbs_up_answer(
    question_id: str,
    answer_id: str,
    current_user: User = Depends(require_auth)
):
    question = await db.questions.find_one({"question_id": question_id}, {"_id": 0})
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    answer = None
    for a in question.get("answers", []):
        if a["answer_id"] == answer_id:
            answer = a
            break
    
    if not answer:
        raise HTTPException(status_code=404, detail="Answer not found")
    
    if current_user.user_id in answer.get("thumbs_up_users", []):
        raise HTTPException(status_code=400, detail="Already liked")
    
    await db.questions.update_one(
        {"question_id": question_id, "answers.answer_id": answer_id},
        {
            "$inc": {"answers.$.thumbs_up": 1},
            "$push": {"answers.$.thumbs_up_users": current_user.user_id}
        }
    )
    
    # Boost answer creator's rank
    await db.users.update_one(
        {"user_id": answer["user_id"]},
        {"$inc": {"rank_points": 10}}
    )
    
    return {"message": "Liked!"}

# ======================= FOLLOW & MESSAGE ROUTES =======================

@api_router.post("/users/{user_id}/follow")
async def follow_user(user_id: str, current_user: User = Depends(require_auth)):
    if user_id == current_user.user_id:
        raise HTTPException(status_code=400, detail="Cannot follow yourself")
    
    target_user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Add to following list
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$addToSet": {"following": user_id}}
    )
    
    # Add to target's followers list
    await db.users.update_one(
        {"user_id": user_id},
        {"$addToSet": {"followers": current_user.user_id}}
    )
    
    return {"message": "User followed successfully"}

@api_router.post("/users/{user_id}/unfollow")
async def unfollow_user(user_id: str, current_user: User = Depends(require_auth)):
    # Remove from following list
    await db.users.update_one(
        {"user_id": current_user.user_id},
        {"$pull": {"following": user_id}}
    )
    
    # Remove from target's followers list
    await db.users.update_one(
        {"user_id": user_id},
        {"$pull": {"followers": current_user.user_id}}
    )
    
    return {"message": "User unfollowed successfully"}

@api_router.get("/users/{user_id}/follow-status")
async def get_follow_status(user_id: str, current_user: User = Depends(require_auth)):
    user = await db.users.find_one({"user_id": current_user.user_id}, {"_id": 0})
    is_following = user_id in user.get("following", [])
    return {"is_following": is_following}

@api_router.post("/messages")
async def send_message(message: MessageCreate, current_user: User = Depends(require_auth)):
    receiver = await db.users.find_one({"user_id": message.receiver_id}, {"_id": 0})
    if not receiver:
        raise HTTPException(status_code=404, detail="Receiver not found")
    
    message_id = f"msg_{uuid.uuid4().hex[:16]}"
    message_doc = {
        "message_id": message_id,
        "sender_id": current_user.user_id,
        "sender_name": current_user.name,
        "receiver_id": message.receiver_id,
        "receiver_name": receiver["name"],
        "content": message.content,
        "read": False,
        "created_at": datetime.now(timezone.utc)
    }
    await db.messages.insert_one(message_doc)
    
    # Emit real-time notification via WebSocket
    await sio.emit("new_message", {
        "message_id": message_id,
        "sender_name": current_user.name,
        "content": message.content
    }, room=message.receiver_id)
    
    return message_doc

@api_router.get("/messages")
async def get_messages(current_user: User = Depends(require_auth)):
    # Get all conversations
    messages = await db.messages.find({
        "$or": [
            {"sender_id": current_user.user_id},
            {"receiver_id": current_user.user_id}
        ]
    }, {"_id": 0}).sort("created_at", -1).to_list(100)
    return messages

@api_router.get("/messages/{user_id}")
async def get_conversation(user_id: str, current_user: User = Depends(require_auth)):
    messages = await db.messages.find({
        "$or": [
            {"sender_id": current_user.user_id, "receiver_id": user_id},
            {"sender_id": user_id, "receiver_id": current_user.user_id}
        ]
    }, {"_id": 0}).sort("created_at", 1).to_list(100)
    
    # Mark as read
    await db.messages.update_many(
        {"sender_id": user_id, "receiver_id": current_user.user_id, "read": False},
        {"$set": {"read": True}}
    )
    
    return messages

# ======================= LEADERBOARD ROUTES =======================

def get_est_time_range(period: str):
    """Get start and end times for given period in EST timezone"""
    est = pytz.timezone('US/Eastern')
    now_est = datetime.now(est)
    
    if period == "day":
        # Today from midnight to now
        start = now_est.replace(hour=0, minute=0, second=0, microsecond=0)
    elif period == "week":
        # This week from Monday midnight
        days_since_monday = now_est.weekday()
        start = now_est.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=days_since_monday)
    elif period == "month":
        # This month from 1st
        start = now_est.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    else:
        # All time
        return None, None
    
    # Convert to UTC for MongoDB queries
    start_utc = start.astimezone(pytz.UTC)
    end_utc = now_est.astimezone(pytz.UTC)
    
    return start_utc, end_utc

@api_router.get("/leaderboard/global")
async def get_global_leaderboard(period: str = "all", limit: int = 50):
    """
    Get global leaderboard with optional time period filtering
    period: "day", "week", "month", or "all"
    """
    start_time, end_time = get_est_time_range(period)
    
    if start_time and end_time:
        # Aggregate study time for the period from study_sessions
        pipeline = [
            {
                "$match": {
                    "start_time": {"$gte": start_time, "$lte": end_time},
                    "completed": True
                }
            },
            {
                "$group": {
                    "_id": "$user_id",
                    "period_study_time": {"$sum": "$duration_seconds"}
                }
            }
        ]
        
        period_stats = await db.study_sessions.aggregate(pipeline).to_list(None)
        period_map = {stat["_id"]: stat["period_study_time"] for stat in period_stats}
        
        # Get all users and add period stats
        users = await db.users.find({}, {"_id": 0}).to_list(None)
        for user in users:
            user["period_study_time"] = period_map.get(user["user_id"], 0)
        
        # Sort by period study time
        users.sort(key=lambda x: x["period_study_time"], reverse=True)
        return users[:limit]
    else:
        # All-time leaderboard
        users = await db.users.find({}, {"_id": 0}).sort("total_study_time", -1).to_list(limit)
        for user in users:
            user["period_study_time"] = user["total_study_time"]
        return users

@api_router.get("/leaderboard/school/{school_id}")
async def get_school_user_leaderboard(school_id: str, period: str = "month", limit: int = 50):
    """
    Get top contributors (users) for a specific school
    period: "month" (default), "week", "day", or "all"
    """
    start_time, end_time = get_est_time_range(period)
    
    if start_time and end_time:
        # Get study time for the period from study_sessions
        pipeline = [
            {
                "$match": {
                    "start_time": {"$gte": start_time, "$lte": end_time},
                    "completed": True
                }
            },
            {
                "$group": {
                    "_id": "$user_id",
                    "period_study_time": {"$sum": "$duration_seconds"}
                }
            }
        ]
        
        period_stats = await db.study_sessions.aggregate(pipeline).to_list(None)
        period_map = {stat["_id"]: stat["period_study_time"] for stat in period_stats}
        
        # Get users from this school
        users = await db.users.find({"school_id": school_id}, {"_id": 0}).to_list(None)
        for user in users:
            user["period_study_time"] = period_map.get(user["user_id"], 0)
        
        # Sort by period study time
        users.sort(key=lambda x: x["period_study_time"], reverse=True)
        return users[:limit]
    else:
        # All-time by rank points
        users = await db.users.find(
            {"school_id": school_id},
            {"_id": 0}
        ).sort("rank_points", -1).to_list(limit)
        for user in users:
            user["period_study_time"] = user["total_study_time"]
        return users

@api_router.get("/leaderboard/study-time")
async def get_study_time_leaderboard(limit: int = 50):
    users = await db.users.find({}, {"_id": 0}).sort("total_study_time", -1).to_list(limit)
    return users

# ======================= MILESTONES =======================

@api_router.get("/milestones")
async def get_all_milestones():
    return MILESTONES

@api_router.get("/milestones/my")
async def get_my_milestones(current_user: User = Depends(require_auth)):
    achieved = current_user.milestones_achieved
    result = []
    for m in MILESTONES:
        milestone = m.copy()
        milestone["achieved"] = m["milestone_id"] in achieved
        result.append(milestone)
    return result

# Include router
app.include_router(api_router)

# Socket.IO app
socket_app = socketio.ASGIApp(sio, app)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Socket.IO events
@sio.event
async def connect(sid, environ):
    logger.info(f"Client connected: {sid}")

@sio.event
async def disconnect(sid):
    logger.info(f"Client disconnected: {sid}")

@sio.event
async def join_study_room(sid, data):
    room = data.get("room", "global")
    await sio.enter_room(sid, room)
    await sio.emit("user_joined", {"sid": sid}, room=room)

@sio.event
async def study_update(sid, data):
    room = data.get("room", "global")
    await sio.emit("leaderboard_update", data, room=room)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
