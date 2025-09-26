// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/access/Ownable.sol";

contract DisasterRecoveryTraining is Ownable {

    enum Gender { Male, Female, Other }
    enum TrainingInterest { FirstAid, ShelterRebuild, FoodSafety, NotAvailable }

    struct Participant {
        uint id;
        address walletAddress;
        string name;
        uint age;
        Gender gender;
        string district;
        TrainingInterest trainingInterest;
        bool hasCompletedTraining;
        string ipfsCid;
    }

    struct Trainer {
        uint id;
        address walletAddress;
        string name;
        string district;
        TrainingInterest[] expertiseAreas;
    }

    // State Variables
    mapping(uint => Participant) public participants;
    mapping(address => uint) public participantIds;

    mapping(uint => Trainer) public trainersById;
    mapping(address => uint) public trainerIds;
    mapping(address => bool) public isTrainer;
    mapping(address => TrainingInterest[]) public trainerExpertise;

    mapping(address => bool) public isAdmin;

    // Counters
    uint public participantCounter;
    uint public trainerCounter;
    uint public sessionsBookedCounter;
    uint public certificatesIssuedCounter;

    uint public bookingFee;

    // Slot bookings: trainer => date => slot => isBooked
    mapping(address => mapping(uint => mapping(uint => bool))) public slotBookings;
    
    // Slot training types: trainer => date => slot => trainingType
    // Slot training types: trainer => date => slot => SlotStatus
    mapping(address => mapping(uint => mapping(uint => TrainingInterest))) public slotTrainingTypes;
    // Events
    event ParticipantRegistered(uint id, address walletAddress, string name);
    event TrainerRegistered(address walletAddress, string name);
    event AdminRegistered(address indexed adminAddress);
    event SlotBooked(address indexed participant, address indexed trainer, uint date, uint slot);
    event CertificateIssued(uint indexed participantId, string ipfsCid);
    event SlotTrainingTypeUpdated(address indexed trainer, uint date, uint slot, TrainingInterest trainingType);

    // Modifiers
    modifier onlyAdmin() {
        require(isAdmin[msg.sender], "Caller is not an admin");
        _;
    }

    modifier onlyParticipant() {
        require(participantIds[msg.sender] != 0, "Caller is not a registered participant");
        _;
    }

    modifier onlyTrainer() {
        require(isTrainer[msg.sender], "Caller is not a registered trainer");
        _;
    }
    
    // Helper function to check if an address has ANY role
    function _isRegistered(address _addr) private view returns (bool) {
        return isAdmin[_addr] || isTrainer[_addr] || participantIds[_addr] != 0;
    }

    constructor() {
        isAdmin[msg.sender] = true;
        bookingFee = 0.01 ether;
        emit AdminRegistered(msg.sender);
    }

    // --- Registration Functions ---
    function registerAdmin() public {
        require(!_isRegistered(msg.sender), "Address already has a role.");
        isAdmin[msg.sender] = true;
        emit AdminRegistered(msg.sender);
    }

    function registerParticipant(string memory _name, uint _age, Gender _gender, string memory _district, TrainingInterest _interest) public {
        require(!_isRegistered(msg.sender), "Address already has a role.");
        participantCounter++;
        participants[participantCounter] = Participant(
            participantCounter, msg.sender, _name, _age, _gender, _district, _interest, false, ""
        );
        participantIds[msg.sender] = participantCounter;
        emit ParticipantRegistered(participantCounter, msg.sender, _name);
    }

    // Original trainer registration (for backward compatibility)
    function registerTrainer(string memory _name, string memory _district) public {
        require(!_isRegistered(msg.sender), "Address already has a role.");
        
        trainerCounter++;
        
        // Default expertise: all areas
        TrainingInterest[] memory defaultExpertise = new TrainingInterest[](3);
        defaultExpertise[0] = TrainingInterest.FirstAid;
        defaultExpertise[1] = TrainingInterest.ShelterRebuild;
        defaultExpertise[2] = TrainingInterest.FoodSafety;
        
        trainersById[trainerCounter] = Trainer(trainerCounter, msg.sender, _name, _district, defaultExpertise);
        trainerIds[msg.sender] = trainerCounter;
        isTrainer[msg.sender] = true;
        
        // Store expertise mapping
        for (uint i = 0; i < defaultExpertise.length; i++) {
            trainerExpertise[msg.sender].push(defaultExpertise[i]);
        }
        
        emit TrainerRegistered(msg.sender, _name);
    }

    // New trainer registration with expertise
    function registerTrainerWithExpertise(string memory _name, string memory _district, TrainingInterest[] memory _expertiseAreas) public {
        require(!_isRegistered(msg.sender), "Address already has a role.");
        require(_expertiseAreas.length > 0, "Must have at least one expertise area.");
        
        trainerCounter++;
        trainersById[trainerCounter] = Trainer(trainerCounter, msg.sender, _name, _district, _expertiseAreas);
        trainerIds[msg.sender] = trainerCounter;
        isTrainer[msg.sender] = true;
        
        // Store expertise mapping
        for (uint i = 0; i < _expertiseAreas.length; i++) {
            trainerExpertise[msg.sender].push(_expertiseAreas[i]);
        }
        
        emit TrainerRegistered(msg.sender, _name);
    }

    // --- Admin-Only Functions ---
    function updateTrainingInterest(uint _participantId, TrainingInterest _newInterest) public onlyAdmin {
        require(_participantId > 0 && _participantId <= participantCounter, "Invalid participant ID.");
        participants[_participantId].trainingInterest = _newInterest;
    }

    function markTrainingAsCompleted(uint _participantId) public onlyAdmin {
        require(_participantId > 0 && _participantId <= participantCounter, "Invalid participant ID.");
        require(!participants[_participantId].hasCompletedTraining, "Training already marked as completed.");
        participants[_participantId].hasCompletedTraining = true;
    }

    function issueCertificate(uint _participantId, string memory _ipfsCid) public onlyAdmin {
        require(_participantId > 0 && _participantId <= participantCounter, "Invalid participant ID.");
        require(bytes(_ipfsCid).length > 0, "IPFS CID cannot be empty.");
        participants[_participantId].ipfsCid = _ipfsCid;
        certificatesIssuedCounter++;
        emit CertificateIssued(_participantId, _ipfsCid);
    }

    // --- Trainer-Only Functions ---
    function setSlotTrainingType(uint _date, uint _slotId, uint _statusType) public onlyTrainer {
        require(_slotId >= 1 && _slotId <= 3, "Invalid slot ID.");
        require(!slotBookings[msg.sender][_date][_slotId], "Cannot change training type for booked slot.");
        require(_statusType <= 3, "Invalid status type.");
    
        TrainingInterest status = TrainingInterest(_statusType);
    
        // If it's not "Not Available", check expertise
        if (status != TrainingInterest.NotAvailable) {
            bool hasExpertise = false;
            TrainingInterest[] memory expertise = trainerExpertise[msg.sender];
            for (uint i = 0; i < expertise.length; i++) {
                if (uint(expertise[i]) == _statusType) {
                    hasExpertise = true;
                    break;
                }
            }
            require(hasExpertise || status == TrainingInterest.NotAvailable, "Trainer does not have expertise in this training type.");
        }
    
        slotTrainingTypes[msg.sender][_date][_slotId] = status;
        emit SlotTrainingTypeUpdated(msg.sender, _date, _slotId, TrainingInterest(_statusType));
    }

    // --- Participant-Only Functions ---
    function bookTrainingSlot(address _trainerAddress, uint _date, uint _slotId) public payable onlyParticipant {
        require(isTrainer[_trainerAddress], "Invalid trainer address.");
        require(_slotId >= 1 && _slotId <= 3, "Invalid slot ID.");
        require(!slotBookings[_trainerAddress][_date][_slotId], "Slot is already booked.");
        require(msg.value == bookingFee, "Incorrect booking fee sent.");

        slotBookings[_trainerAddress][_date][_slotId] = true;
        sessionsBookedCounter++;
        
        (bool success, ) = owner().call{value: msg.value}("");
        require(success, "Fee transfer failed.");

        emit SlotBooked(msg.sender, _trainerAddress, _date, _slotId);
    }

    // --- Public Getter Functions ---
    function getParticipant(uint _id) public view returns (Participant memory) {
        require(_id > 0 && _id <= participantCounter, "Invalid participant ID.");
        return participants[_id];
    }

    function getTrainer(uint _id) public view returns (Trainer memory) {
        require(_id > 0 && _id <= trainerCounter, "Invalid trainer ID.");
        return trainersById[_id];
    }
    
    function getTrainerSchedule(address _trainerAddress, uint _date) public view returns (bool, bool, bool) {
        return (
            slotBookings[_trainerAddress][_date][1],
            slotBookings[_trainerAddress][_date][2],
            slotBookings[_trainerAddress][_date][3]
        );
    }

    function getTrainerDetailedSchedule(address _trainerAddress, uint _date) public view returns (uint, uint, uint) {
        return (
            uint(slotTrainingTypes[_trainerAddress][_date][1]),
            uint(slotTrainingTypes[_trainerAddress][_date][2]),
            uint(slotTrainingTypes[_trainerAddress][_date][3])
        );
    }

    function getTrainerExpertise(address _trainerAddress) public view returns (TrainingInterest[] memory) {
        require(isTrainer[_trainerAddress], "Address is not a registered trainer.");
        return trainerExpertise[_trainerAddress];
    }

    // Helper function to check if trainer has specific expertise
    function trainerHasExpertise(address _trainerAddress, TrainingInterest _trainingType) public view returns (bool) {
        if (!isTrainer[_trainerAddress]) return false;
        
        TrainingInterest[] memory expertise = trainerExpertise[_trainerAddress];
        for (uint i = 0; i < expertise.length; i++) {
            if (expertise[i] == _trainingType) {
                return true;
            }
        }
        return false;
    }

    // Get all trainer addresses (helpful for frontend)
    function getAllTrainerAddresses() public view returns (address[] memory) {
        address[] memory addresses = new address[](trainerCounter);
        for (uint i = 1; i <= trainerCounter; i++) {
            addresses[i-1] = trainersById[i].walletAddress;
        }
        return addresses;
    }
}