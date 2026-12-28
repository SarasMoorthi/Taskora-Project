from http import client

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from database import get_supabase_client

app = FastAPI(
    title="Taskora API",
    description="Backend API for Taskora",
    version="1.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://taskora-frontend.onrender.com"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Authentication security
security = HTTPBearer()


# Validate the logged-in user's access token
def get_current_supabase_client(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    token = credentials.credentials

    client = get_supabase_client(token)

    try:
        user_response = client.auth.get_user(token)

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    if not user_response.user:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    return client


# Get current logged-in user's details
def get_current_user_details(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    token = credentials.credentials

    client = get_supabase_client(token)

    try:
        user_response = client.auth.get_user(token)

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    if not user_response.user:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    return {
        "user_id": user_response.user.id,
        "email": user_response.user.email
    }



class HomeResponse(BaseModel):
    message: str


class HealthResponse(BaseModel):
    status: str

    # =============================================
# TASK REQUEST MODEL
# =============================================


class TaskCreate(BaseModel):
    title: str = Field(min_length=1)
    description: str | None = None
    priority: str = "Medium"
    status: str = "New"
    due_date: str | None = None
    user_id: str | None = None
    allow_duplicate: bool = False



# =============================================
# TASK UPDATE MODEL
# =============================================


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    priority: str | None = None
    status: str | None = None
    due_date: str | None = None
    user_id: str | None = None
    sort_order: int | None = None
    allow_duplicate: bool = False


# =============================================
# CHECK FOR DUPLICATE TASK TITLES
# =============================================

def find_duplicate_task(client, owner_id, title, exclude_task_id=None):

    response = (
        client
        .table("tasks")
        .select("id, title")
        .eq("user_id", owner_id)
        .execute()
    )

    existing_tasks = response.data or []

    duplicate = next(
        (
            existing_task
            for existing_task in existing_tasks
            if existing_task["id"] != exclude_task_id
            and (existing_task["title"] or "").strip().casefold()
                == title.strip().casefold()
        ),
        None
    )

    return duplicate


@app.get("/home", response_model=HomeResponse)
def home():
    return {
        "message": "Welcome to Taskora API!"
    }


@app.get("/health", response_model=HealthResponse)
def health_check():
    return {
        "status": "healthy"
    }

@app.get("/db-test")
def test_database(
    client = Depends(get_current_supabase_client)
):
    try:
        response = (
            client
            .table("tasks")
            .select("id")
            .limit(1)
            .execute()
        )

        return {
            "status": "success",
            "message": "Python connected to Supabase!",
            "database_response": response.data
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

 # =============================================
# GET ALL TASKS
# =============================================

@app.get("/tasks")
def get_tasks(
    client = Depends(get_current_supabase_client)
):

    try:
        response = (
            client
            .table("tasks")
            .select("*")
            .order("sort_order", desc=False)
            .order("created_at", desc=True)
            .execute()
        )

        tasks = response.data or []

        return {
            "status": "success",
            "total_tasks": len(tasks),
            "tasks": tasks
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

 
# =============================================
# CREATE NEW TASK
# =============================================

@app.post("/tasks")
def create_task(
    task: TaskCreate,
    client = Depends(get_current_supabase_client),
    current_user = Depends(get_current_user_details)
):

    try:
        # Default owner is the logged-in user
        owner_id = current_user["user_id"]
        owner_email = current_user["email"]

        # Check whether another user was selected
        if task.user_id and task.user_id != owner_id:

            # Verify the logged-in user's role
            profile_response = (
                client
                .table("profiles")
                .select("role")
                .eq("user_id", owner_id)
                .single()
                .execute()
            )

            if profile_response.data["role"] != "admin":
                raise HTTPException(
                    status_code=403,
                    detail="Only administrators can assign tasks to other users"
                )

            # Retrieve the selected user's email
            target_response = (
                client
                .table("profiles")
                .select("email")
                .eq("user_id", task.user_id)
                .single()
                .execute()
            )

            owner_id = task.user_id
            owner_email = target_response.data["email"]


             # =============================================
        # ENFORCE 10 ACTIVE TASK LIMIT
        # =============================================

        ACTIVE_STATUSES = ["New", "In Progress", "On Hold"]

        active_tasks_response = (
            client
            .table("tasks")
            .select("id")
            .eq("user_id", owner_id)
            .in_("status", ACTIVE_STATUSES)
            .limit(10)
            .execute()
        )

        active_task_count = len(
            active_tasks_response.data or []
        )

        if active_task_count >= 10:
            raise HTTPException(
                status_code=400,
                detail="This user already has 10 active tasks. Complete an existing task before creating another."
            )

        # =============================================
        # CHECK FOR DUPLICATE TASK TITLE
        # =============================================

        duplicate = find_duplicate_task(
            client,
            owner_id,
            task.title
        )

        if duplicate and not task.allow_duplicate:
            raise HTTPException(
                status_code=409,
                detail={
                    "message": "A task with this title already exists.",
                    "duplicate_title": duplicate["title"]
                }
            )


        # Prepare task data
        task_data = {
            "user_id": owner_id,
            "owner_email": owner_email,
            "title": task.title,
            "description": task.description,
            "priority": task.priority,
            "status": "New",
            "due_date": task.due_date,
            "sort_order": 0
        }

        # Insert task into Supabase
        response = (
            client
            .table("tasks")
            .insert(task_data)
            .execute()
        )

        return {
            "status": "success",
            "message": "Task created successfully!",
            "task": response.data
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

# =============================================
# UPDATE EXISTING TASK
# =============================================

@app.put("/tasks/{task_id}")
def update_task(
    task_id: str,
    task: TaskUpdate,
    client = Depends(get_current_supabase_client),
    current_user = Depends(get_current_user_details)
):

    try:
        # Get only fields supplied by the frontend
        update_data = task.model_dump(exclude_unset=True)
        allow_duplicate = update_data.pop("allow_duplicate", False)

        if not update_data:
            raise HTTPException(
                status_code=400,
                detail="No fields provided for update"
            )

        # Retrieve existing task details
        existing_response = (
            client
            .table("tasks")
            .select("user_id, status, title")
            .eq("id", task_id)
            .execute()
        )

        if not existing_response.data:
            raise HTTPException(
                status_code=404,
                detail="Task not found"
            )

        existing_task = existing_response.data[0]

        # =============================================
        # ADMIN TASK REASSIGNMENT
        # =============================================

        requested_owner_id = update_data.pop("user_id", None)

        target_owner_id = (
            requested_owner_id
            if requested_owner_id is not None
            else existing_task["user_id"]
        )

        owner_changing = (
            target_owner_id != existing_task["user_id"]
        )

        if owner_changing:

            # Verify the logged-in user's role
            profile_response = (
                client
                .table("profiles")
                .select("role")
                .eq("user_id", current_user["user_id"])
                .single()
                .execute()
            )

            if profile_response.data["role"] != "admin":
                raise HTTPException(
                    status_code=403,
                    detail="Only administrators can reassign tasks"
                )

            # Retrieve the selected user's email
            target_response = (
                client
                .table("profiles")
                .select("email")
                .eq("user_id", target_owner_id)
                .single()
                .execute()
            )

            if not target_response.data:
                raise HTTPException(
                    status_code=404,
                    detail="Selected user not found"
                )

            update_data["user_id"] = target_owner_id
            update_data["owner_email"] = target_response.data["email"]

                    # =============================================
        # CHECK FOR DUPLICATE TASK TITLE
        # =============================================

        new_title = update_data.get(
            "title",
            existing_task["title"]
        )

        duplicate = find_duplicate_task(
            client,
            target_owner_id,
            new_title,
            exclude_task_id=task_id
        )

        if duplicate and not allow_duplicate:
            raise HTTPException(
                status_code=409,
                detail={
                    "message": "A task with this title already exists.",
                    "duplicate_title": duplicate["title"]
                }
            )

        # =============================================
        # ENFORCE 10 ACTIVE TASK LIMIT
        # =============================================

        ACTIVE_STATUSES = ["New", "In Progress", "On Hold"]

        target_status = update_data.get(
            "status",
            existing_task["status"]
        )

        status_becoming_active = (
            target_status in ACTIVE_STATUSES
            and existing_task["status"] not in ACTIVE_STATUSES
        )

        if (
            target_status in ACTIVE_STATUSES
            and (status_becoming_active or owner_changing)
        ):

            active_tasks_response = (
                client
                .table("tasks")
                .select("id")
                .eq("user_id", target_owner_id)
                .in_("status", ACTIVE_STATUSES)
                .neq("id", task_id)
                .execute()
            )

            active_task_count = len(
                active_tasks_response.data or []
            )

            if active_task_count >= 10:
                raise HTTPException(
                    status_code=400,
                    detail="This user already has 10 active tasks. Complete an existing task before activating another."
                )

        # =============================================
        # UPDATE TASK IN SUPABASE
        # =============================================

        response = (
            client
            .table("tasks")
            .update(update_data)
            .eq("id", task_id)
            .execute()
        )

        if not response.data:
            raise HTTPException(
                status_code=404,
                detail="Task not found or you do not have permission to update it"
            )

        return {
            "status": "success",
            "message": "Task updated successfully!",
            "task": response.data
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# =============================================
# DELETE EXISTING TASK
# =============================================

@app.delete("/tasks/{task_id}")
def delete_task(
    task_id: str,
    client = Depends(get_current_supabase_client)
):

    try:
        response = (
            client
            .table("tasks")
            .delete()
            .eq("id", task_id)
            .execute()
        )

        if not response.data:
            raise HTTPException(
                status_code=404,
                detail="Task not found or you do not have permission to delete it"
            )

        return {
            "status": "success",
            "message": "Task deleted successfully!",
            "deleted_task": response.data
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
