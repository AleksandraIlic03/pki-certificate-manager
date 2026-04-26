import React, { useState, useEffect } from 'react';
import { zxcvbn, zxcvbnOptions } from 'zxcvbn-ts';
import './PasswordStrengthIndicator.css';

const PasswordStrengthIndicator = ({ password, onChange }) => {
    const [strength, setStrength] = useState(null);
    const [feedback, setFeedback] = useState('');

    useEffect(() => {
        if (!password) {
            setStrength(null);
            setFeedback('');
            return;
        }

        const result = zxcvbn(password);
        setStrength(result.score);
        
        const messages = {
            0: 'Very weak password',
            1: 'Weak password',
            2: 'Acceptable password',
            3: 'Strong password',
            4: 'Very strong password'
        };

        let feedbackText = messages[result.score];
        

        if (result.feedback.suggestions && result.feedback.suggestions.length > 0) {
            feedbackText += ': ' + result.feedback.suggestions[0];
        } else if (result.feedback.warning) {
            feedbackText += ': ' + result.feedback.warning;
        }

        setFeedback(feedbackText);
    }, [password]);

    if (!password) {
        return null;
    }

    const getStrengthColor = (score) => {
        switch (score) {
            case 0:
                return '#d32f2f'; // Crvena
            case 1:
                return '#f57c00'; // Narandžasta
            case 2:
                return '#fbc02d'; // Žuta
            case 3:
                return '#7cb342'; // Svetlo zelena
            case 4:
                return '#388e3c'; // Tamno zelena
            default:
                return '#ccc';
        }
    };

    const getStrengthPercentage = (score) => {
        return ((score + 1) / 5) * 100;
    };

    return (
        <div className="password-strength-indicator">
            <div className="strength-bar-container">
                <div
                    className="strength-bar"
                    style={{
                        width: `${getStrengthPercentage(strength)}%`,
                        backgroundColor: getStrengthColor(strength),
                        transition: 'width 0.3s ease, background-color 0.3s ease'
                    }}
                />
            </div>
            <p className="strength-feedback">{feedback}</p>
        </div>
    );
};

export default PasswordStrengthIndicator;
