import { supabase } from './supabase.js';
window.supabase = supabase;

// =============================================
// 1. CHECK LOGIN SESSION
// =============================================

const { data, error } = await supabase.auth.getUser();

if (error || !data.user) {
    window.location.href = '/login.html';

} else {

    const user = data.user;
    let isAdmin = false;

    // Display logged-in user's email
    document.getElementById('userEmail').textContent = user.email;


    // =============================================
    // 2. LOGOUT FUNCTIONALITY
    // =============================================

    const logoutButton = document.getElementById('logoutButton');

    logoutButton.addEventListener('click', async function () {

        const { error } = await supabase.auth.signOut();

        if (error) {
            alert(error.message);
        } else {
            window.location.href = '/login.html';
        }

    });


    // =============================================
    // 3. RETRIEVE USER PROFILE AND ROLE
    // =============================================

    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .single();

    const userRole = document.getElementById('userRole');
    const adminPanel = document.getElementById('adminPanel');
    const taskWorkspace = document.getElementById('taskWorkspace');

    if (profileError || !profile) {

        console.error('Profile error:', profileError);
        userRole.textContent = 'Role unavailable';

        adminPanel.hidden = true;
        taskWorkspace.hidden = true;

    } else {

        isAdmin = profile.role === 'admin';

        // Display role
        userRole.textContent = isAdmin
            ? 'Role: Admin'
            : 'Role: User';

        // Display appropriate dashboard
        adminPanel.hidden = !isAdmin;
        taskWorkspace.hidden = false;

        document.getElementById('taskBoardTitle').textContent =
            isAdmin ? 'All Tasks' : 'My Task Dashboard';

        // Show assignment option only to Admin
        document.getElementById('taskOwnerField').hidden = !isAdmin;


        // =============================================
        // 4. REGISTERED USERS AND TASK ASSIGNMENT
        // =============================================

        // Stores user ID and email for task owner display
        const userEmails = new Map();

        userEmails.set(user.id, user.email);

        if (isAdmin) {

            const { data: users, error: usersError } = await supabase
                .from('profiles')
                .select('user_id, email, role, created_at')
                .order('created_at', { ascending: true });

            const usersTable = document.getElementById('adminUsers');
            const taskOwner = document.getElementById('taskOwner');

            if (usersError) {

                console.error('Unable to load users:', usersError);

            } else {

                // Clear existing table rows
                usersTable.replaceChildren();

                // Clear existing dropdown options
                taskOwner.replaceChildren();

                // Default dropdown option
                const defaultOption = document.createElement('option');
                defaultOption.value = '';
                defaultOption.textContent = 'Select a user';
                taskOwner.appendChild(defaultOption);

                // Process registered users
                users.forEach(account => {

                    // Store user email for task cards
                    userEmails.set(account.user_id, account.email);

                    // Create table row
                    const row = document.createElement('tr');

                    const emailCell = document.createElement('td');
                    emailCell.textContent = account.email;

                    const roleCell = document.createElement('td');
                    roleCell.textContent = account.role;

                    const dateCell = document.createElement('td');

                    dateCell.textContent = account.created_at
                        ? new Date(account.created_at).toLocaleDateString(
                            'en-MY',
                            {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric'
                            }
                        )
                        : 'Unavailable';

                    row.append(emailCell, roleCell, dateCell);
                    usersTable.appendChild(row);

                    // Add registered user to assignment dropdown
                    const option = document.createElement('option');

                    option.value = account.user_id;
                    option.textContent = account.email;

                    taskOwner.appendChild(option);

                });

                // Update registered user count
                document.getElementById('totalUsers').textContent =
                    users.length;

            }
        }

// =============================================
// ACTIVE TASK LIMIT
// =============================================

const ACTIVE_TASK_LIMIT = 10;

const ACTIVE_STATUSES = [
    'New',
    'In Progress',
    'On Hold'
];

const activeTaskCount = document.getElementById(
    'activeTaskCount'
);

const activeTaskRemaining = document.getElementById(
    'activeTaskRemaining'
);

const activeTaskProgress = document.getElementById(
    'activeTaskProgress'
);
        // =============================================
        // 5. KANBAN COLUMN CONFIGURATION
        // =============================================

        const taskColumns = {

            'New': {
                container: 'tasksNew',
                count: 'countNew'
            },

            'In Progress': {
                container: 'tasksInProgress',
                count: 'countInProgress'
            },

            'Complete': {
                container: 'tasksComplete',
                count: 'countComplete'
            },

            'On Hold': {
                container: 'tasksOnHold',
                count: 'countOnHold'
            }

        };


        // Format ETA date
        function formatDate(dateValue) {

            if (!dateValue) {
                return 'Not set';
            }

            return new Date(dateValue + 'T00:00:00')
                .toLocaleDateString('en-MY', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                });

        }

// =============================================
// UPDATE ACTIVE TASK COUNTER
// =============================================

function updateActiveTaskSummary(tasks) {

    let ownerId = user.id;

    // Admin views the selected user's task allowance
    if (isAdmin) {
        ownerId = taskOwner.value;

        if (!ownerId) {
            activeTaskCount.textContent = '— / 10';
            activeTaskRemaining.textContent =
                'Select a user to view their task allowance.';
            activeTaskProgress.style.width = '0%';
            return;
        }
    }

    const count = tasks.filter(task =>
        task.user_id === ownerId &&
        ACTIVE_STATUSES.includes(task.status)
    ).length;

    const remaining = Math.max(
        0,
        ACTIVE_TASK_LIMIT - count
    );

    const percentage = Math.min(
        100,
        (count / ACTIVE_TASK_LIMIT) * 100
    );

    activeTaskCount.textContent =
        `${count} / ${ACTIVE_TASK_LIMIT}`;

    activeTaskRemaining.textContent =
        remaining > 0
            ? `${remaining} tasks available`
            : 'You have reached your active task limit.';

    activeTaskProgress.style.width = `${percentage}%`;
}


// =============================================
// 6. LOAD TASKS FROM SUPABASE
// =============================================

// Store the latest tasks for frontend validation
let cachedTasks = [];

async function loadTasks() {

  
// =============================================
// LOAD TASKS THROUGH PYTHON FASTAPI
// =============================================

const { data: { session }, error: sessionError } =
    await supabase.auth.getSession();

if (sessionError || !session) {
    console.error('Unable to retrieve login session:', sessionError);
    return;
}

let tasks = [];

try {

    const response = await fetch(
        'https://taskora-6a5h.onrender.com/tasks',
        {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${session.access_token}`
            }
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.detail || 'Unable to load tasks'
        );
    }

   tasks = result.tasks || [];

// Keep the latest tasks available for frontend validation
cachedTasks = tasks;

console.log('Tasks loaded through Python API:', tasks.length);
} catch (error) {

    console.error('Drag and drop update error:', error);

    // Show the error immediately
    window.alert(
        error instanceof Error
            ? error.message
            : 'Unable to update task position. Please try again.'
    );

    // Restore the task positions after the popup closes
    try {
        await loadTasks();
    } catch (reloadError) {
        console.error('Unable to reload tasks:', reloadError);
    }

}

            // Update active task counter
updateActiveTaskSummary(tasks);

            // Clear existing cards and counts
            Object.values(taskColumns).forEach(column => {

                document.getElementById(column.container)
                    .replaceChildren();

                document.getElementById(column.count).textContent =
                    '0 tasks';

            });

            const counts = {
                'New': 0,
                'In Progress': 0,
                'Complete': 0,
                'On Hold': 0
            };


            // Display each task
       
tasks.forEach(task => {

    const column = taskColumns[task.status];

    if (!column) return;

const card = document.createElement('div');
card.className = 'task-card';
card.draggable = true;

card.dataset.taskId = task.id;
card.dataset.status = task.status;
card.dataset.userId = task.user_id;

card.addEventListener('dragstart', function (event) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', task.id);
    card.classList.add('dragging');
});

card.addEventListener('dragend', function () {
    card.classList.remove('dragging');
});


    // Task title
    const title = document.createElement('h4');
    title.textContent = task.title;

    // Description
    const description = document.createElement('p');
    description.className = 'task-description';
    description.textContent = task.description || 'No description';

    // Owner email
    const owner = document.createElement('div');
    owner.className = 'task-meta';

    const ownerLabel = document.createElement('span');
    ownerLabel.textContent = 'Owner';

    const ownerValue = document.createElement('strong');
    ownerValue.textContent =
        task.owner_email ||
        userEmails.get(task.user_id) ||
        'Unknown user';

    owner.append(ownerLabel, ownerValue);

    // Priority badge
    const priority = document.createElement('div');
    priority.className = 'task-meta';

    const priorityLabel = document.createElement('span');
    priorityLabel.textContent = 'Priority';

    const priorityBadge = document.createElement('span');
    const priorityClass = String(task.priority || 'medium')
        .toLowerCase();

    priorityBadge.className = 'priority-badge priority-' + priorityClass;
    priorityBadge.textContent = task.priority || 'Medium';

    priority.append(priorityLabel, priorityBadge);

    // ETA
    const eta = document.createElement('div');
    eta.className = 'task-meta';

    const etaLabel = document.createElement('span');
    etaLabel.textContent = 'ETA';

    const etaValue = document.createElement('strong');
    etaValue.textContent = formatDate(task.due_date);

    eta.append(etaLabel, etaValue);

    // Add everything to the card
    card.append(title, description, owner, priority, eta);

// Edit task button
const actions = document.createElement('div');
actions.className = 'task-actions';

const editButton = document.createElement('button');
editButton.type = 'button';
editButton.className = 'edit-task-button';
editButton.textContent = 'Edit';

editButton.addEventListener('click', function () {
    openEditTask(task);
});

// Delete task button
const deleteButton = document.createElement('button');
deleteButton.type = 'button';
deleteButton.className = 'delete-task-button';
deleteButton.textContent = 'Delete';


deleteButton.addEventListener('click', async function () {

    const confirmed = confirm(
        'Are you sure you want to delete this task?'
    );

    if (!confirmed) {
        return;
    }

    try {

        // Get current login session
        const { data: { session }, error: sessionError } =
            await supabase.auth.getSession();

        if (sessionError || !session) {
            throw new Error('Your login session has expired. Please log in again.');
        }

        // Call Python FastAPI DELETE endpoint
        const response = await fetch(
            `https://taskora-6a5h.onrender.com/tasks/${task.id}`,
            {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${session.access_token}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.detail || 'Unable to delete task');
        }

        console.log('Deleted through Python API:', result);

        alert('Task deleted successfully!');

        await loadTasks();

    } catch (error) {

        console.error('Delete task error:', error);
        alert('Unable to delete task: ' + error.message);

    }

});


// Add both buttons to the task card
actions.appendChild(editButton);
actions.appendChild(deleteButton);

card.appendChild(actions);


    document.getElementById(column.container).appendChild(card);

    counts[task.status]++;

    }); // End tasks.forEach loop


            // Update Kanban column counts
            Object.entries(taskColumns).forEach(([status, column]) => {

                document.getElementById(column.count).textContent =
                    counts[status] + ' tasks';

            });


            // Update Admin total task count
            const totalTasks = document.getElementById('totalTasks');

            if (totalTasks) {
                totalTasks.textContent = tasks.length;
            }


async function updateTaskViaApi(taskId, updateData, accessToken) {

    const response = await fetch(
        `https://taskora-6a5h.onrender.com/tasks/${taskId}`,
        {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify(updateData)
        }
    );

    const result = await response.json();

    if (!response.ok) {

        let errorMessage = 'Unable to update task.';

        if (typeof result.detail === 'string') {
            errorMessage = result.detail;

        } else if (result.detail && typeof result.detail === 'object') {
            errorMessage =
                result.detail.message ||
                result.detail.error ||
                JSON.stringify(result.detail);

        } else if (result.message) {
            errorMessage = result.message;
        }

        throw new Error(errorMessage);
    }

    return result;
}

// =============================================
// DRAG AND DROP - ALL COLUMNS
// =============================================

Object.entries(taskColumns).forEach(([status, column]) => {

    const container = document.getElementById(column.container);
    const dropZone = container.parentElement;

        // Prevent duplicate drag-and-drop event listeners
    if (dropZone.dataset.dragDropInitialized === 'true') {
        return;
    }

    dropZone.dataset.dragDropInitialized = 'true';

    // Allow dropping anywhere inside the column
    dropZone.addEventListener('dragover', function (event) {

        event.preventDefault();

        const draggedCard = document.querySelector(
            '.task-card.dragging'
        );

        if (!draggedCard) return;

        dropZone.classList.add('drag-over');

        const otherCards = [
            ...container.querySelectorAll(
                '.task-card:not(.dragging)'
            )
        ];

        let closestCard = null;
        let closestOffset = Number.NEGATIVE_INFINITY;

        otherCards.forEach(card => {

            const rect = card.getBoundingClientRect();

            const offset =
                event.clientY - rect.top - rect.height / 2;

            if (offset < 0 && offset > closestOffset) {
                closestOffset = offset;
                closestCard = card;
            }

        });

        if (closestCard) {
            container.insertBefore(draggedCard, closestCard);
        } else {
            container.appendChild(draggedCard);
        }

    });

    dropZone.addEventListener('dragleave', function (event) {

        if (!dropZone.contains(event.relatedTarget)) {
            dropZone.classList.remove('drag-over');
        }

    });

  
    // Save task status and order through Python API
    dropZone.addEventListener('drop', async function (event) {

        event.preventDefault();
        dropZone.classList.remove('drag-over');

        const draggedCard = document.querySelector(
            '.task-card.dragging'
        );

        if (!draggedCard) return;

        try {

            // Get current login session
            const { data: { session }, error: sessionError } =
                await supabase.auth.getSession();

            if (sessionError || !session) {
                throw new Error('Your login session has expired.');
            }

      


            const originalStatus = draggedCard.dataset.status;


// =============================================
// FRONTEND ACTIVE TASK LIMIT VALIDATION
// =============================================

if (
    !ACTIVE_STATUSES.includes(originalStatus) &&
    ACTIVE_STATUSES.includes(status)
) {

    const taskOwnerId = draggedCard.dataset.userId;

    const activeTaskCount = cachedTasks.filter(task =>
        task.user_id === taskOwnerId &&
        ACTIVE_STATUSES.includes(task.status)
    ).length;

    if (activeTaskCount >= ACTIVE_TASK_LIMIT) {

        window.alert(
            'This user already has 10 active tasks. Complete an existing task before activating another.'
        );

        await loadTasks();
        return;
    }
}


            const originalContainer = document.getElementById(
                taskColumns[originalStatus].container
            );


// Prepare all required updates
const updatePromises = [];

// Update remaining cards in the original column
if (originalStatus !== status) {

    const remainingCards = [
        ...originalContainer.querySelectorAll('.task-card')
    ];

    remainingCards.forEach((card, index) => {
        updatePromises.push(
            updateTaskViaApi(
                card.dataset.taskId,
                { sort_order: index },
                session.access_token
            )
        );
    });
}

// Update destination column order
const destinationCards = [
    ...container.querySelectorAll('.task-card')
];

destinationCards.forEach((card, index) => {

    const updateData = {
        sort_order: index
    };

    // Change status only for the dragged task
    if (card.dataset.taskId === draggedCard.dataset.taskId) {
        updateData.status = status;
    }

    updatePromises.push(
        updateTaskViaApi(
            card.dataset.taskId,
            updateData,
            session.access_token
        )
    );
});

// Execute all updates concurrently
await Promise.all(updatePromises);

console.log('Drag and drop updates completed through Python API');

await loadTasks();



        } catch (error) {

            console.error('Drag and drop update error:', error);

             // Display the actual backend error
            alert(
                error.message ||
                'Unable to update task position. Please try again.'
            );

            // Restore the board using the latest database records
            await loadTasks();

           

        }

    }); // End drop event listener

}); // End Object.entries(taskColumns).forEach

} // End loadTasks()

// =============================================
// 7. CREATE AND EDIT TASKS
// =============================================

const taskForm = document.getElementById('taskForm');
const taskMessage = document.getElementById('taskMessage');
const taskOwner = document.getElementById('taskOwner');

// Refresh active task count when Admin selects a user
if (isAdmin) {
    taskOwner.addEventListener('change', async function () {
        await loadTasks();
    });
}

let editingTaskId = null;

const taskModalTitle = document.getElementById('taskModalTitle');
const taskSubmitButton = document.getElementById('taskSubmitButton');
const taskModal = document.getElementById('taskModal');


// =============================================
// OPEN EXISTING TASK FOR EDITING
// =============================================
function resetTaskModalPosition() {
    taskModal.classList.remove('edit-positioned');

    const modalContent = taskModal.querySelector(
        '.task-modal-content'
    );

    modalContent.style.top = '';
    modalContent.style.position = '';
    modalContent.style.left = '';
    modalContent.style.transform = '';
    modalContent.style.maxHeight = '';
}

function openEditTask(task) {

    editingTaskId = task.id;

    document.getElementById('taskTitle').value =
        task.title || '';

    document.getElementById('taskDescription').value =
        task.description || '';

    document.getElementById('taskPriority').value =
        task.priority || 'Medium';

    document.getElementById('taskDueDate').value =
        task.due_date || '';

    if (isAdmin) {
        taskOwner.value = task.user_id;
    }

    taskModalTitle.textContent = 'Edit Task';
    taskSubmitButton.textContent = 'Update Task';
    taskMessage.textContent = '';

    const modalContent = taskModal.querySelector(
        '.task-modal-content'
    );

    taskModal.classList.add('edit-positioned');
    taskModal.hidden = false;

    modalContent.style.position = 'fixed';
    modalContent.style.left = '50%';
    modalContent.style.transform = 'translateX(-50%)';

    requestAnimationFrame(() => {

    const taskCard = document.querySelector(
        `.task-card[data-task-id="${task.id}"]`
    );

    if (!taskCard) return;

    const cardRect = taskCard.getBoundingClientRect();
    const modalHeight = modalContent.offsetHeight;
    const viewportHeight = window.innerHeight;

    let top = cardRect.top;

    if (top + modalHeight > viewportHeight - 20) {
        top = cardRect.bottom - modalHeight;
    }

    top = Math.max(
        20,
        Math.min(top, viewportHeight - modalHeight - 20)
    );

    modalContent.style.top = `${top}px`;
});
}

// =============================================
// CREATE OR UPDATE TASK
// =============================================

taskForm.addEventListener('submit', async function (event) {

    event.preventDefault();

    const title = document.getElementById('taskTitle').value.trim();
    const description = document.getElementById('taskDescription').value.trim();
    const priority = document.getElementById('taskPriority').value;
    const dueDate = document.getElementById('taskDueDate').value;

    let ownerId = user.id;

    if (isAdmin) {
        ownerId = taskOwner.value;

        if (!ownerId) {
            taskMessage.textContent =
                'Please select a user to assign this task.';
            return;
        }
    }

    if (!title) {
        taskMessage.textContent = 'Please enter a task title.';
        return;
    }

    taskMessage.textContent = 'Saving task...';
    taskSubmitButton.disabled = true;

    try {

        const taskData = {
            user_id: ownerId,
            owner_email: userEmails.get(ownerId) || user.email,
            title: title,
            description: description || null,
            priority: priority,
            due_date: dueDate || null
        };


// =============================================
// GET CURRENT SUPABASE LOGIN SESSION
// =============================================

const { data: { session }, error: sessionError } =
    await supabase.auth.getSession();

if (sessionError || !session) {
    throw new Error(
        'Your login session has expired. Please log in again.'
    );
}

// =============================================
// PREPARE TASK DATA FOR PYTHON API
// =============================================

const apiTaskData = {
    title: title,
    description: description || null,
    priority: priority,
    due_date: dueDate || null,
    user_id: ownerId,
    allow_duplicate: false
};

let apiUrl = 'https://taskora-6a5h.onrender.com/tasks';
let apiMethod = 'POST';

// Select API method for editing
if (editingTaskId) {
    apiUrl += `/${editingTaskId}`;
    apiMethod = 'PUT';
}

// =============================================
// FIRST REQUEST TO PYTHON
// =============================================

let response = await fetch(apiUrl, {
    method: apiMethod,
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`
    },
    body: JSON.stringify(apiTaskData)
});

let result = await response.json();

// =============================================
// CHECK FOR DUPLICATE TASK TITLE
// =============================================

if (
    response.status === 409 &&
    result.detail &&
    typeof result.detail === 'object'
) {

    const duplicateTitle = result.detail.duplicate_title;

    const confirmed = confirm(
        'A task with this title already exists.\n\n' +
        'Title: ' + duplicateTitle +
        '\n\nAre you sure you want to continue?'
    );

    if (!confirmed) {

        taskMessage.textContent = editingTaskId
            ? 'Task update cancelled.'
            : 'Task creation cancelled.';
                closeTaskPopup();
        return;
    }

    // User confirmed duplicate
    apiTaskData.allow_duplicate = true;

    // Send second request to Python
    response = await fetch(apiUrl, {
        method: apiMethod,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify(apiTaskData)
    });

    result = await response.json();
}

// =============================================
// HANDLE API ERRORS
// =============================================

if (!response.ok) {

    const errorMessage =
        typeof result.detail === 'object'
            ? result.detail.message
            : result.detail;

    throw new Error(
        errorMessage || 'Unable to save task'
    );
}



console.log('Task saved through Python API:', result);

        // Successful save
        taskForm.reset();
        editingTaskId = null;

        taskModal.hidden = true;

        resetTaskModalPosition();

        taskModalTitle.textContent = 'Create New Task';
        taskSubmitButton.textContent = 'Save Task';

        taskMessage.textContent = '';

        await loadTasks();

    } catch (error) {

        console.error('Task save error:', error);

        taskMessage.textContent =
            'Unable to save task: ' + error.message;

    } finally {

        taskSubmitButton.disabled = false;

    }

});


// =============================================
// 8. OPEN AND CLOSE CREATE TASK POPUP
// =============================================

const openTaskModal =
    document.getElementById('openTaskModal');

const cancelTaskModal =
    document.getElementById('cancelTaskModal');

const taskModalBackdrop =
    document.getElementById('taskModalBackdrop');

// Open popup for new task
openTaskModal.addEventListener('click', function () {

    editingTaskId = null;

     resetTaskModalPosition();

    taskForm.reset();

    taskModalTitle.textContent = 'Create New Task';
    taskSubmitButton.textContent = 'Save Task';

    taskMessage.textContent = '';

    taskModal.hidden = false;

});

// Close popup
function closeTaskPopup() {

    taskModal.hidden = true;

    resetTaskModalPosition();

    taskForm.reset();

    taskMessage.textContent = '';

    editingTaskId = null;

}

// Cancel button
cancelTaskModal.addEventListener(
    'click',
    closeTaskPopup
);

// Click outside popup
taskModalBackdrop.addEventListener(
    'click',
    closeTaskPopup
);



        // =============================================
        // 9. LOAD TASKS WHEN DASHBOARD OPENS
        // =============================================

        await loadTasks();

    }

}
