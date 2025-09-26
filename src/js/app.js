// src/js/app.js (Fixed Version with Training Schedule Feature)
let provider;
let signer;
let contract;
let userAccount;
let bookingFee; // To store the booking fee from the contract

const trainingInterestMap = { 0: "First Aid", 1: "Shelter Rebuild", 2: "Food Safety" };

// === INITIALIZATION ===
window.addEventListener('load', async () => {
    const loadingScreen = document.getElementById('loadingScreen');
    const appContainer = document.querySelector('.app-container');
    if (loadingScreen) loadingScreen.style.display = 'none';
    if (appContainer) appContainer.style.display = 'block';
    
    setupEventListeners();
    await initializeApp();
});

async function initializeApp() {
    if (typeof window.ethereum === 'undefined') {
        return createNotification("MetaMask is not installed. Please install it to use this DApp.", "error");
    }
    provider = new ethers.providers.Web3Provider(window.ethereum);
    window.ethereum.on('accountsChanged', () => window.location.reload());
    window.ethereum.on('chainChanged', () => window.location.reload());
    try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) await connectWallet();
        else updateConnectionStatus(false);
    } catch (err) {
        console.error("Could not get accounts:", err);
    }
}

async function connectWallet() {
    try {
        await provider.send("eth_requestAccounts", []);
        signer = provider.getSigner();
        userAccount = await signer.getAddress();
        const contractData = await (await fetch("/DisasterRecoveryTraining.json")).json();
        const networkId = (await provider.getNetwork()).chainId.toString();
        
        if (!contractData.networks[networkId]) {
             return createNotification(`Contract not deployed on this network (ID: ${networkId}). Please connect to Ganache.`, "error");
        }
        
        const contractAddress = contractData.networks[networkId].address;
        contract = new ethers.Contract(contractAddress, contractData.abi, signer);
        bookingFee = await contract.bookingFee();

        await updateConnectionStatus(true);
        createNotification("Wallet connected successfully!", "success");
    } catch (error) {
        console.error("Wallet Connection Failed:", error);
        createNotification("Failed to connect wallet. See console for details.", "error");
        updateConnectionStatus(false);
    }
}

async function updateConnectionStatus(isConnected) {
    const connectBtn = document.getElementById('connectBtn');
    const accountInfo = document.getElementById('accountInfo');
    const dot = document.querySelector('#networkIndicator .indicator-dot');
    const netNameSpan = document.getElementById('networkName');

    if (isConnected && userAccount) {
        connectBtn.style.display = 'none'; accountInfo.style.display = 'flex';
        document.getElementById('userAddress').textContent = `${userAccount.slice(0, 6)}...${userAccount.slice(-4)}`;
        const balance = await provider.getBalance(userAccount);
        document.getElementById('userBalance').textContent = `${parseFloat(ethers.utils.formatEther(balance)).toFixed(4)} ETH`;
        netNameSpan.textContent = 'Ganache'; dot.classList.add('connected');
        await loadDashboardStats();
        // Check if user is a trainer to show management section
        await checkIfUserIsTrainer();
    } else {
        connectBtn.style.display = 'flex'; accountInfo.style.display = 'none';
        netNameSpan.textContent = 'Disconnected'; dot.classList.remove('connected');
    }
}

// === CONTRACT INTERACTION FUNCTIONS ===

async function registerParticipant() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    const p = {
        name: document.getElementById("pName").value.trim(),
        age: document.getElementById("pAge").value,
        gender: document.getElementById("pGender").value,
        district: document.getElementById("pDistrict").value.trim(),
        interest: document.getElementById("pInterest").value
    };
    if (!p.name || !p.age || !p.district) return createNotification("Please fill all fields.", "error");
    
    try {
        const tx = await contract.registerParticipant(p.name, p.age, p.gender, p.district, p.interest);
        await handleTransaction(tx, "Participant registered successfully!");
        document.getElementById("participant-reg-tab").querySelector("form").reset();
    } catch (err) { handleContractError(err, "Failed to register participant"); }
}

async function registerTrainer() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    const name = document.getElementById("trainerName").value.trim();
    const district = document.getElementById("trainerDistrict").value.trim();
    
    // Get selected expertise areas
    const expertiseAreas = [];
    if (document.getElementById("expertiseFirstAid").checked) expertiseAreas.push(0);
    if (document.getElementById("expertiseShelterRebuild").checked) expertiseAreas.push(1);
    if (document.getElementById("expertiseFoodSafety").checked) expertiseAreas.push(2);
    
    if (!name || !district) return createNotification("Please fill all fields.", "error");
    if (expertiseAreas.length === 0) return createNotification("Please select at least one area of expertise.", "error");

    try {
        // Register trainer with expertise areas
        const tx = await contract.registerTrainerWithExpertise(name, district, expertiseAreas);
        await handleTransaction(tx, "Trainer registered successfully!");
        document.getElementById("trainer-reg-tab").querySelector("form").reset();
        // Show schedule management section if this user is now a trainer
        checkIfUserIsTrainer();
    } catch (err) { 
        // Fallback to old registration method if new method doesn't exist
        if (err.message.includes("registerTrainerWithExpertise is not a function")) {
            try {
                const tx = await contract.registerTrainer(name, district);
                await handleTransaction(tx, "Trainer registered successfully! (Note: Expertise areas not supported by current contract)");
                document.getElementById("trainer-reg-tab").querySelector("form").reset();
            } catch (err2) { 
                handleContractError(err2, "Failed to register trainer"); 
            }
        } else {
            handleContractError(err, "Failed to register trainer"); 
        }
    }
}

async function registerAdmin() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    try {
        const tx = await contract.registerAdmin();
        await handleTransaction(tx, "Admin registered successfully!");
    } catch (err) { handleContractError(err, "Failed to register admin"); }
}

async function updateInterest() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    const id = document.getElementById('updateId').value;
    const interest = document.getElementById('updateInterest').value;
    if(!id) return createNotification("Please provide a participant ID.", "error");

    try {
        const tx = await contract.updateTrainingInterest(id, interest);
        await handleTransaction(tx, "Participant interest updated!");
    } catch (err) { handleContractError(err, "Failed to update interest"); }
}

async function markCompleted() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    const id = document.getElementById('updateId').value;
    if(!id) return createNotification("Please provide a participant ID.", "error");

    try {
        const tx = await contract.markTrainingAsCompleted(id);
        await handleTransaction(tx, "Training marked as complete!");
    } catch (err) { handleContractError(err, "Failed to mark as complete"); }
}

async function issueCertificate() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    const id = document.getElementById('certParticipantId').value;
    const cid = document.getElementById('certIpfsHash').value.trim();
    if(!id || !cid) return createNotification("Please provide Participant ID and IPFS Hash.", "error");

    try {
        const tx = await contract.issueCertificate(id, cid);
        await handleTransaction(tx, "Certificate issued successfully!");
    } catch (err) { handleContractError(err, "Failed to issue certificate"); }
}

async function verifyCertificate() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    const id = document.getElementById('certParticipantId').value;
    const resultDiv = document.getElementById('certificateResult');
    if(!id) return createNotification("Please provide a participant ID.", "error");

    try {
        const participant = await contract.getParticipant(id);
        if (participant.ipfsCid) {
            resultDiv.innerHTML = `✅ Certificate Found! <a href="https://ipfs.io/ipfs/${participant.ipfsCid}" target="_blank">View on IPFS</a>`;
        } else {
            resultDiv.innerHTML = `❌ No certificate found for this ID.`;
        }
    } catch (err) { handleContractError(err, "Failed to verify certificate"); }
}

async function findTrainerSchedule() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    const trainerAddress = document.getElementById('scheduleTrainerAddress').value.trim();
    const dateStr = document.getElementById('scheduleDate').value;
    if(!ethers.utils.isAddress(trainerAddress) || !dateStr) {
        return createNotification("Please enter a valid trainer address and date.", "error");
    }
    const date = new Date(dateStr);
    const timestamp = Math.floor(date.getTime() / 1000);

    try {
        const schedule = await contract.getTrainerSchedule(trainerAddress, timestamp);
        let detailedSchedule = null;
        try {
            detailedSchedule = await contract.getTrainerDetailedSchedule(trainerAddress, timestamp);
        } catch (e) {
            console.log("Detailed schedule not available");
        }
        
        const slotsGrid = document.getElementById('slotsGrid');
        let slotsHtml = '';
        
        for (let slot = 1; slot <= 3; slot++) {
            const slotTime = slot === 1 ? '9:00-9:30 AM' : 
                           slot === 2 ? '9:31-10:00 AM' : '10:01-10:30 AM';
            const isBooked = schedule[slot - 1];
            
            if (!isBooked && detailedSchedule) {
                const slotType = detailedSchedule[slot - 1];
                if (slotType == 3) { // Not Available
                    slotsHtml += `<button class="slot-btn" disabled>Slot ${slot} (${slotTime}) - Trainer Unavailable</button>`;
                } else {
                    const trainingName = trainingInterestMap[slotType] || 'General Training';
                    slotsHtml += `<button class="slot-btn" data-slot="${slot}">${slotTime} - ${trainingName}</button>`;
                }
            } else if (isBooked) {
                slotsHtml += `<button class="slot-btn" disabled>Slot ${slot} (${slotTime}) - Already Booked</button>`;
            } else {
                slotsHtml += `<button class="slot-btn" data-slot="${slot}">Slot ${slot} (${slotTime})</button>`;
            }
        }
        
        slotsGrid.innerHTML = slotsHtml;
        document.querySelectorAll('.slot-btn:not([disabled])').forEach(btn => {
            btn.addEventListener('click', () => bookSlot(trainerAddress, timestamp, btn.dataset.slot));
        });
    } catch (err) { 
        handleContractError(err, "Failed to fetch schedule"); 
    }
}

async function bookSlot(trainerAddress, date, slot) {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    try {
        const tx = await contract.bookTrainingSlot(trainerAddress, date, slot, { value: bookingFee });
        await handleTransaction(tx, `Slot ${slot} booked successfully!`);
        await findTrainerSchedule(); // Refresh schedule
    } catch (err) { handleContractError(err, "Failed to book slot"); }
}

// === NEW TRAINING SCHEDULE FEATURE ===
async function loadAllTrainerSchedules() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    
    const dateStr = document.getElementById('viewScheduleDate').value;
    const trainingTypeFilter = document.getElementById('filterTrainingType').value;
    if (!dateStr) {
        return createNotification("Please select a date to view schedules.", "error");
    }

    const date = new Date(dateStr);
    const timestamp = Math.floor(date.getTime() / 1000);
    const container = document.getElementById('allSchedulesContainer');
    
    // Show loading state
    container.innerHTML = `
        <div style="text-align: center; padding: 2rem;">
            <i class="fas fa-spinner fa-spin" style="font-size: 2rem; color: var(--primary-color);"></i>
            <p style="margin-top: 1rem;">Loading all trainer schedules...</p>
        </div>
    `;

    try {
        // Get all trainers from the contract
        const trainerCount = await contract.trainerCounter();
        const trainers = [];
        
        // Fetch all trainer details
        for (let i = 1; i <= trainerCount; i++) {
            try {
                const trainer = await contract.getTrainer(i);
                // Get trainer expertise if function exists
                let expertise = [];
                try {
                    expertise = await contract.getTrainerExpertise(trainer.walletAddress);
                } catch (e) {
                    // If expertise function doesn't exist, assume all areas
                    expertise = [0, 1, 2];
                }
                
                trainers.push({
                    id: i,
                    name: trainer.name,
                    district: trainer.district,
                    walletAddress: trainer.walletAddress,
                    expertise: expertise
                });
            } catch (err) {
                console.log(`Trainer ${i} not found or error:`, err);
            }
        }

        if (trainers.length === 0) {
            container.innerHTML = `
                <div class="schedule-placeholder">
                    <i class="fas fa-exclamation-circle"></i>
                    <p>No trainers found in the system. Please register some trainers first.</p>
                </div>
            `;
            return;
        }

        // Filter trainers by training type if specified
        let filteredTrainers = trainers;
        if (trainingTypeFilter !== 'all') {
            filteredTrainers = trainers.filter(trainer => 
                trainer.expertise.includes(parseInt(trainingTypeFilter))
            );
        }

        if (filteredTrainers.length === 0) {
            container.innerHTML = `
                <div class="schedule-placeholder">
                    <i class="fas fa-filter"></i>
                    <p>No trainers found with expertise in ${trainingInterestMap[trainingTypeFilter]}.</p>
                </div>
            `;
            return;
        }

        // Fetch schedules for filtered trainers
        let schedulesHtml = `
            <div class="schedules-header">
                <h3><i class="fas fa-calendar-day"></i> Training Schedules for ${date.toDateString()}</h3>
                ${trainingTypeFilter !== 'all' ? `<p>Showing trainers with <strong>${trainingInterestMap[trainingTypeFilter]}</strong> expertise</p>` : ''}
            </div>
            <div class="trainers-schedules">
        `;

        for (const trainer of filteredTrainers) {
            try {
                // Get basic schedule (booked/available)
                const schedule = await contract.getTrainerSchedule(trainer.walletAddress, timestamp);
                
                // Get detailed schedule with training types if function exists
                let detailedSchedule = null;
                try {
                    detailedSchedule = await contract.getTrainerDetailedSchedule(trainer.walletAddress, timestamp);
                } catch (e) {
                    // Function doesn't exist, use basic schedule
                }
                
                const expertiseNames = trainer.expertise.map(e => trainingInterestMap[e]).join(', ');
                
                schedulesHtml += `
                    <div class="trainer-schedule-card glass-card">
                        <div class="trainer-info">
                            <h4><i class="fas fa-chalkboard-teacher"></i> ${trainer.name}</h4>
                            <p><i class="fas fa-map-marker-alt"></i> District: ${trainer.district}</p>
                            <p class="trainer-address"><i class="fas fa-wallet"></i> ${trainer.walletAddress.slice(0, 6)}...${trainer.walletAddress.slice(-4)}</p>
                            <p class="trainer-expertise"><i class="fas fa-star"></i> Expertise: ${expertiseNames}</p>
                        </div>
                        <div class="schedule-slots">
                `;

                // Generate slots with training types if available
                for (let slot = 1; slot <= 3; slot++) {
                    const isBooked = schedule[slot - 1];
                    const slotTime = slot === 1 ? '9:00 - 9:30 AM' : 
                                   slot === 2 ? '9:31 - 10:00 AM' : '10:01 - 10:30 AM';
                    
                    let trainingType = '';
                    if (detailedSchedule && isBooked) {
                        const typeIndex = detailedSchedule[slot - 1];
                        trainingType = trainingInterestMap[typeIndex] || 'General';
                    }

                    schedulesHtml += `
                        <div class="slot-item ${isBooked ? 'booked' : 'available'}">
                            <div class="slot-info">
                                <span class="slot-time">${slotTime}</span>
                                ${trainingType ? `<span class="slot-training-type">${trainingType}</span>` : ''}
                            </div>
                            <span class="slot-status">
                                ${isBooked ? '<i class="fas fa-times"></i> Booked' : '<i class="fas fa-check"></i> Available'}
                            </span>
                        </div>
                    `;
                }

                schedulesHtml += `
                        </div>
                        <div class="availability-summary">
                            ${3 - (schedule[0] + schedule[1] + schedule[2])} of 3 slots available
                        </div>
                    </div>
                `;
            } catch (err) {
                console.error(`Error fetching schedule for trainer ${trainer.name}:`, err);
                schedulesHtml += `
                    <div class="trainer-schedule-card glass-card error">
                        <div class="trainer-info">
                            <h4><i class="fas fa-chalkboard-teacher"></i> ${trainer.name}</h4>
                            <p><i class="fas fa-map-marker-alt"></i> District: ${trainer.district}</p>
                        </div>
                        <div class="error-message">
                            <i class="fas fa-exclamation-triangle"></i>
                            Could not load schedule for this trainer
                        </div>
                    </div>
                `;
            }
        }

        schedulesHtml += `</div>`;
        container.innerHTML = schedulesHtml;

    } catch (err) {
        handleContractError(err, "Failed to load trainer schedules");
        container.innerHTML = `
            <div class="schedule-placeholder error">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Error loading trainer schedules. Please try again.</p>
                <p style="font-size: 0.9em; margin-top: 1rem;">Make sure you have registered trainers in the system first.</p>
            </div>
        `;
    }
}

// Check if current user is a trainer and show management section
async function checkIfUserIsTrainer() {
    if (!contract || !userAccount) return;
    
    try {
        // Try to get trainer info for current user
        const isTrainer = await contract.isTrainer(userAccount);
        const managementSection = document.getElementById('trainerScheduleManagement');
        
        if (isTrainer) {
            managementSection.style.display = 'block';
        } else {
            managementSection.style.display = 'none';
        }
    } catch (err) {
        // Function might not exist in contract
        document.getElementById('trainerScheduleManagement').style.display = 'none';
    }
}

// Load trainer's own schedule for management
async function loadMySchedule() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    
    const dateStr = document.getElementById('manageScheduleDate').value;
    if (!dateStr) {
        return createNotification("Please select a date to manage your schedule.", "error");
    }

    const date = new Date(dateStr);
    const timestamp = Math.floor(date.getTime() / 1000);
    const container = document.getElementById('myScheduleContainer');
    
    try {
        const schedule = await contract.getTrainerSchedule(userAccount, timestamp);
        let detailedSchedule = null;
        
        try {
            detailedSchedule = await contract.getTrainerDetailedSchedule(userAccount, timestamp);
        } catch (e) {
            console.log("Detailed schedule not available");
        }

        let expertise = [0, 1, 2];
        try {
            expertise = await contract.getTrainerExpertise(userAccount);
        } catch (e) {
            console.log("Expertise not available");
        }

        let scheduleHtml = `
            <h4>Your Schedule for ${date.toDateString()}</h4>
            <div class="my-schedule-slots">
        `;

        for (let slot = 1; slot <= 3; slot++) {
            const isBooked = schedule[slot - 1];
            const slotTime = slot === 1 ? '9:00 - 9:30 AM' : 
                           slot === 2 ? '9:31 - 10:00 AM' : '10:01 - 10:30 AM';
            
            let currentTrainingType = detailedSchedule ? detailedSchedule[slot - 1] : 0;

            scheduleHtml += `
                <div class="my-slot-item ${isBooked ? 'booked' : 'available'}">
                    <div class="slot-header">
                        <strong>${slotTime}</strong>
                        <span class="slot-status">${isBooked ? 'Booked by participant' : 'Available'}</span>
                    </div>
                    ${!isBooked ? `
                        <div class="slot-management">
                            <label>Set training type for this slot:</label>
                            <select id="trainingType${slot}" class="form-input">
                                ${expertise.map(exp => 
                                    `<option value="${exp}" ${currentTrainingType == exp ? 'selected' : ''}>${trainingInterestMap[exp]}</option>`
                                ).join('')}
                                <option value="3" ${currentTrainingType == 3 ? 'selected' : ''}>Not Available</option>
                            </select>
                            <button type="button" class="submit-btn small" onclick="updateSlotTrainingType(${timestamp}, ${slot})">
                                Update Slot
                            </button>
                        </div>
                    ` : `
                        <div class="slot-booked-info">
                            <p>This slot is booked for: <strong>${currentTrainingType < 3 ? trainingInterestMap[currentTrainingType] : 'Not Set'}</strong></p>
                        </div>
                    `}
                </div>
            `;
        }

        scheduleHtml += `</div>`;
        container.innerHTML = scheduleHtml;

    } catch (err) {
        console.error("Error loading schedule:", err);
        container.innerHTML = `
            <p class="error-message">Could not load your schedule. Make sure you are registered as a trainer.</p>
        `;
    }
}

// Update specific slot training type
async function updateSlotTrainingType(timestamp, slot) {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    
    const trainingType = document.getElementById(`trainingType${slot}`).value;
    
    try {
        const tx = await contract.setSlotTrainingType(timestamp, slot, trainingType);
        await handleTransaction(tx, `Slot ${slot} training type updated successfully!`);
        loadMySchedule(); // Refresh the schedule
    } catch (err) {
        if (err.message.includes("setSlotTrainingType is not a function")) {
            createNotification("Slot training type management is not supported by the current contract.", "warning");
        } else {
            handleContractError(err, "Failed to update slot training type");
        }
    }
}

async function searchByDistrict() {
    if (!contract) return createNotification("Please connect wallet first.", "error");
    const district = document.getElementById('searchDistrict').value.trim();
    if(!district) return createNotification("Please enter a district.", "error");

    const tableBody = document.getElementById('searchResultsTable');
    tableBody.innerHTML = `<tr><td colspan="5">Searching...</td></tr>`;

    try {
        const count = await contract.participantCounter();
        let results = [];
        for (let i = 1; i <= count; i++) {
            const p = await contract.getParticipant(i);
            if (p.district.toLowerCase().includes(district.toLowerCase())) {
                results.push(p);
            }
        }

        if (results.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="5">No participants found in this district.</td></tr>`;
        } else {
            tableBody.innerHTML = results.map(p => `
                <tr>
                    <td>${p.id.toString()}</td>
                    <td>${p.name}</td>
                    <td>${p.district}</td>
                    <td>${trainingInterestMap[p.trainingInterest]}</td>
                    <td>${p.hasCompletedTraining ? 'Yes' : 'No'}</td>
                </tr>
            `).join('');
        }
    } catch (err) {
        handleContractError(err, "Failed to perform search");
        tableBody.innerHTML = `<tr><td colspan="5">Error during search.</td></tr>`;
    }
}

// === UTILITY AND UI FUNCTIONS ===

async function loadDashboardStats() {
    if (!contract) return;
    try {
        const [pCount, tCount, sCount, cCount] = await Promise.all([
            contract.participantCounter(),
            contract.trainerCounter(),
            contract.sessionsBookedCounter(),
            contract.certificatesIssuedCounter()
        ]);
        document.getElementById("participantsCount").textContent = pCount.toString();
        document.getElementById("trainersCount").textContent = tCount.toString();
        document.getElementById("sessionsCount").textContent = sCount.toString();
        document.getElementById("certificatesCount").textContent = cCount.toString();
    } catch (error) {
        console.error("Could not load dashboard stats:", error);
    }
}

async function handleTransaction(tx, successMessage) {
    createNotification("Transaction sent... waiting for confirmation.", "warning");
    await tx.wait();
    createNotification(successMessage, "success");
    await loadDashboardStats();
}

function handleContractError(err, customMessage) {
    console.error("Smart Contract Error:", err);
    let message = err.reason || customMessage;
    if (err.message.includes("user rejected transaction")) {
        message = "Transaction rejected by user.";
    }
    createNotification(message, "error");
}

function setupEventListeners() {
    document.getElementById('connectBtn').addEventListener('click', connectWallet);
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => { e.preventDefault(); switchSection(link.dataset.section); });
    });
    document.querySelectorAll('.tab-btn').forEach(button => {
        button.addEventListener('click', () => switchTab(button.dataset.tab, '.tab-content', '.tab-btn'));
    });
    // Link buttons to functions
    document.getElementById('participantRegisterBtn').addEventListener('click', registerParticipant);
    document.getElementById('trainerRegisterBtn').addEventListener('click', registerTrainer);
    document.getElementById('adminRegisterBtn').addEventListener('click', registerAdmin);
    document.getElementById('updateInterestBtn').addEventListener('click', updateInterest);
    document.getElementById('markCompleteBtn').addEventListener('click', markCompleted);
    document.getElementById('issueCertBtn').addEventListener('click', issueCertificate);
    document.getElementById('verifyCertBtn').addEventListener('click', verifyCertificate);
    document.getElementById('findScheduleBtn').addEventListener('click', findTrainerSchedule);
    document.getElementById('searchBtn').addEventListener('click', searchByDistrict);
    // NEW: Add event listeners for the training schedule features
    document.getElementById('loadAllSchedulesBtn').addEventListener('click', loadAllTrainerSchedules);
    document.getElementById('loadMyScheduleBtn').addEventListener('click', loadMySchedule);
}

function switchSection(sectionId) {
    document.querySelectorAll(".content-section").forEach(s => s.classList.remove("active"));
    document.getElementById(`${sectionId}Section`).classList.add("active");
    document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
    const activeLink = document.querySelector(`.nav-link[data-section="${sectionId}"]`);
    if(activeLink) activeLink.classList.add("active");
}

function switchTab(tabId, contentSelector, btnSelector) {
    document.querySelectorAll(contentSelector).forEach(c => c.classList.remove("active"));
    document.getElementById(`${tabId}-tab`).classList.add("active");
    document.querySelectorAll(btnSelector).forEach(b => b.classList.remove("active"));
    document.querySelector(`${btnSelector}[data-tab="${tabId}"]`).classList.add("active");
}

function createNotification(message, type = "info") {
    const container = document.getElementById("notificationContainer");
    if (!container) return;
    const notification = document.createElement("div");
    notification.className = `notification ${type}`;
    const icon = type === "success" ? "fa-check-circle" : "fa-times-circle";
    notification.innerHTML = `<div class="notification-icon"><i class="fas ${icon}"></i></div><div>${message}</div>`;
    container.appendChild(notification);
    setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => notification.remove(), 300);
    }, 5000);
}