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
    country: Optional[str] = None
    total_study_time: int = 0
    current_streak: int = 0
    longest_streak: int = 0
    rank_points: int = 0
    current_music: Optional[str] = None
    current_subject: Optional[str] = None
    is_studying: bool = False
    music_listening: bool = False
    current_session_start: Optional[datetime] = None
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
    colors: Dict[str, str]
    logo: Optional[str] = "🎓"
    total_study_hours: int = 0
    member_count: int = 0
    monthly_hours: int = 0
    is_monthly_winner: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SchoolCreate(BaseModel):
    name: str
    colors: Dict[str, str]
    logo: Optional[str] = "🎓"

class StudySession(BaseModel):
    session_id: str
    user_id: str
    start_time: datetime
    end_time: Optional[datetime] = None
    duration_seconds: int = 0
    study_mode: str = "free"
    breaks_taken: int = 0
    early_exits: int = 0
    completed: bool = False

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
    session_token = request.cookies.get("session_token")
    if session_token:
        return session_token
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

@api_router.get("/health")
async def health_check():
    """Health check endpoint for monitoring and debugging"""
    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "service": "study-ranked-api",
        "version": "1.0.0"
    }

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
        "logo": school.logo,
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
    
    return {
        "school_id": school_id,
        "name": school.name,
        "colors": school.colors,
        "logo": school.logo,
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
    start_time, end_time = get_est_time_range("month")
    
    # Optimized: Single aggregation pipeline for all schools
    pipeline = [
        {
            "$match": {
                "start_time": {"$gte": start_time, "$lte": end_time},
                "completed": True
            }
        },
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
            "$group": {
                "_id": "$user.school_id",
                "total_seconds": {"$sum": "$duration_seconds"}
            }
        }
    ]
    
    # Get all monthly stats in one query
    monthly_stats_list = await db.study_sessions.aggregate(pipeline).to_list(None)
    monthly_stats_map = {stat["_id"]: stat["total_seconds"] for stat in monthly_stats_list}
    
    # Get active students count for all schools in one query
    active_pipeline = [
        {
            "$match": {"is_studying": True}
        },
        {
            "$group": {
                "_id": "$school_id",
                "count": {"$sum": 1}
            }
        }
    ]
    active_stats_list = await db.users.aggregate(active_pipeline).to_list(None)
    active_stats_map = {stat["_id"]: stat["count"] for stat in active_stats_list}
    
    # Get all schools
    schools = await db.schools.find({}, {"_id": 0}).to_list(100)
    
    result = []
    for school in schools:
        school_id = school["school_id"]
        monthly_seconds = monthly_stats_map.get(school_id, 0)
        active_count = active_stats_map.get(school_id, 0)
        
        result.append({
            "school_id": school_id,
            "name": school["name"],
            "colors": school["colors"],
            "logo": school.get("logo", "🎓"),
            "monthly_study_seconds": monthly_seconds,
            "monthly_study_hours": monthly_seconds / 3600,
            "active_students_count": active_count,
            "member_count": school.get("member_count", 0)
        })
    
    result.sort(key=lambda x: x["monthly_study_seconds"], reverse=True)
    return result

@api_router.get("/schools/winner")
async def get_monthly_winner():
    start_time, end_time = get_est_time_range("month")
    schools = await db.schools.find({}, {"_id": 0}).to_list(100)
    
    if not schools:
        return None
    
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
    
    school_stats.sort(key=lambda x: x["monthly_study_seconds"], reverse=True)
    
    if school_stats and school_stats[0]["monthly_study_seconds"] > 0:
        return school_stats[0]
    
    return None

@api_router.get("/schools/top-contributors")
async def get_schools_top_contributors(limit_per_school: int = 3):
    schools_response = await get_schools_monthly_leaderboard()
    
    result = []
    for school in schools_response:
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
    study_mode: str = "free",
    current_user: User = Depends(require_auth)
):
    session_id = f"session_{uuid.uuid4().hex[:12]}"
    start_time = datetime.now(timezone.utc)
    session = {
        "session_id": session_id,
        "user_id": current_user.user_id,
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
    
    if user_data.get("school_id"):
        active_count = await db.users.count_documents({
            "school_id": user_data["school_id"],
            "is_studying": True
        })
        await sio.emit("school_active_update", {
            "school_id": user_data["school_id"],
            "active_count": active_count
        }, room="school_leaderboard")
    
    return {
        "session_id": session_id,
        "user_id": current_user.user_id,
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
    
    if current_user.school_id:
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

# ======================= LEADERBOARD ROUTES =======================

def get_est_time_range(period: str):
    est = pytz.timezone('US/Eastern')
    now_est = datetime.now(est)
    
    if period == "day":
        start = now_est.replace(hour=0, minute=0, second=0, microsecond=0)
    elif period == "week":
        days_since_monday = now_est.weekday()
        start = now_est.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=days_since_monday)
    elif period == "month":
        start = now_est.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    else:
        return None, None
    
    start_utc = start.astimezone(pytz.UTC)
    end_utc = now_est.astimezone(pytz.UTC)
    
    return start_utc, end_utc

@api_router.get("/leaderboard/global")
async def get_global_leaderboard(period: str = "all", limit: int = 50):
    start_time, end_time = get_est_time_range(period)
    
    if start_time and end_time:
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
        
        users = await db.users.find({}, {"_id": 0}).to_list(None)
        for user in users:
            user["period_study_time"] = period_map.get(user["user_id"], 0)
        
        users.sort(key=lambda x: x["period_study_time"], reverse=True)
        return users[:limit]
    else:
        users = await db.users.find({}, {"_id": 0}).sort("total_study_time", -1).to_list(limit)
        for user in users:
            user["period_study_time"] = user["total_study_time"]
        return users

@api_router.get("/leaderboard/school/{school_id}")
async def get_school_user_leaderboard(school_id: str, period: str = "month", limit: int = 50):
    start_time, end_time = get_est_time_range(period)
    
    if start_time and end_time:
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
        
        users = await db.users.find({"school_id": school_id}, {"_id": 0}).to_list(None)
        for user in users:
            user["period_study_time"] = period_map.get(user["user_id"], 0)
        
        users.sort(key=lambda x: x["period_study_time"], reverse=True)
        return users[:limit]
    else:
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
    allow_credentials=False,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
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
