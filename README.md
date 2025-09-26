# Disaster Recovery Training Management DApp

A decentralized application (DApp) built with Solidity and MetaMask for managing disaster recovery training programs. This application provides a comprehensive platform for administrators, trainers, and participants to manage training sessions, bookings, and certifications.

## 🚀 Features

- **User Registration System**: Three user roles - Admin, Participant, and Trainer
- **Training Management**: Create, schedule, and manage disaster recovery training sessions
- **Booking System**: Participants can book available training slots
- **Schedule Viewing**: Real-time training schedule and availability
- **Participant Data Management**: Update and manage participant information
- **MetaMask Integration**: Secure payment processing through MetaMask wallet
- **Digital Certificates**: IPFS-stored certificates issued upon training completion
- **Blockchain Security**: All data stored securely on the blockchain

## 🛠️ Technology Stack

- **Smart Contracts**: Solidity
- **Frontend**: HTML5, CSS3, JavaScript
- **Blockchain Interaction**: Web3.js
- **Wallet Integration**: MetaMask
- **Development Framework**: Truffle Suite
- **Local Blockchain**: Ganache
- **Storage**: IPFS for certificate storage
- **Styling**: CSS with responsive design

## 📁 Project Structure

```
Disaster-recovery-dApp/
├── contracts/                    # Smart contracts
│   ├── DisasterRecoveryTraining.sol
│   └── Migrations.sol
├── migrations/                   # Deployment scripts
│   ├── 1_initial_migration.js
│   └── 2_deploy_contracts.js
├── src/                         # Frontend application
│   ├── index.html              # Main application page
│   ├── components/             # Reusable components
│   │   ├── header.html
│   │   └── footer.html
│   ├── css/                    # Styling
│   │   ├── styles.css
│   │   └── styles.min.css
│   └── js/                     # JavaScript files
│       └── app.js
├── build/                      # Compiled contracts (auto-generated)
├── test/                       # Test files
├── truffle-config.js          # Truffle configuration
├── bs-config.json            # Browser-sync configuration
└── package.json              # Dependencies and scripts
```

## 🚀 Quick Start

### Prerequisites

- Node.js (v16.x or later)
- npm or yarn
- MetaMask browser extension
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/Nicgott99/Disaster-Recovery-Training-Management-DApp-Development.git
   cd Disaster-Recovery-Training-Management-DApp-Development
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start Ganache (Local Blockchain)**
   ```bash
   npm run ganache
   ```

4. **Deploy Smart Contracts**
   ```bash
   npm run migrate
   ```

5. **Start Development Server**
   ```bash
   npm run dev
   ```

6. **Open your browser and navigate to** `http://localhost:3000`

## 📋 Available Scripts

- `npm run ganache` - Start local blockchain (Ganache)
- `npm run migrate` - Deploy smart contracts
- `npm run dev` - Start development server
- `npm test` - Run test suite
- `npm run build` - Build for production

## 🔧 Configuration

### MetaMask Setup

1. Install MetaMask browser extension
2. Create or import a wallet
3. Connect to your local Ganache network:
   - Network Name: Ganache
   - RPC URL: http://127.0.0.1:8545
   - Chain ID: 1337
   - Currency Symbol: ETH

### Truffle Configuration

The project is configured to work with Ganache on `localhost:8545`. You can modify the configuration in `truffle-config.js` if needed.

## 🎯 How to Use

### For Administrators
1. **Register as Admin** - Set up admin account
2. **Create Training Sessions** - Schedule new disaster recovery training
3. **Manage Participants** - View and manage registered participants
4. **Issue Certificates** - Award certificates to completed participants

### For Trainers
1. **Register as Trainer** - Create trainer profile
2. **View Assigned Sessions** - Check scheduled training sessions
3. **Update Session Status** - Mark sessions as completed
4. **Manage Participants** - Track participant progress

### For Participants
1. **Register** - Create participant account
2. **Browse Training** - View available training sessions
3. **Book Sessions** - Reserve training slots
4. **Make Payments** - Pay via MetaMask
5. **Receive Certificates** - Get IPFS-stored certificates

## 🔐 Smart Contract Features

- **Role-based Access Control** - Different permissions for Admin, Trainer, and Participant
- **Training Session Management** - Create, update, and track training sessions
- **Booking System** - Secure booking with payment integration
- **Certificate Issuance** - Automated certificate generation and IPFS storage
- **Payment Processing** - Secure ETH payments via smart contracts

## 🌐 Browser Compatibility

- Chrome (recommended with MetaMask)
- Firefox
- Safari
- Edge

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- OpenZeppelin for secure smart contract templates
- Truffle Suite for development framework
- MetaMask for wallet integration
- IPFS for decentralized storage

## 📞 Contact

**Developer**: Nicgott99  
**GitHub**: [@Nicgott99](https://github.com/Nicgott99)  
**Repository**: [Disaster-Recovery-Training-Management-DApp-Development](https://github.com/Nicgott99/Disaster-Recovery-Training-Management-DApp-Development)

---

⭐ Star this repository if you found it helpful!